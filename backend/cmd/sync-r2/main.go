package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/db"
	"github.com/ntat/kale-taps-backend/internal/storage"
)

var mimeTypes = map[string]string{
	".jpg":  "image/jpeg",
	".jpeg": "image/jpeg",
	".png":  "image/png",
	".webp": "image/webp",
	".svg":  "image/svg+xml",
}

func main() {
	uploadsDir := flag.String("uploads-dir", "./uploads", "Local uploads directory to sync to R2")
	staticDir := flag.String("static-dir", "../frontend/public/images", "Static images directory to sync when -include-static is set")
	includeStatic := flag.Bool("include-static", false, "Also upload static product/shop images from -static-dir to R2")
	initDB := flag.Bool("init-db", false, "Run database migrations and seed starter catalog + admin user before syncing URLs")
	updateDB := flag.Bool("update-db", false, "Rewrite matching /uploads/... and /images/... URLs in PostgreSQL to R2 URLs")
	force := flag.Bool("force", false, "Upload even if object already exists in R2")
	dryRun := flag.Bool("dry-run", false, "Print actions without uploading or modifying the database")
	flag.Parse()

	cfg := config.Load()
	r2Client, err := storage.NewR2Client(storage.R2Config{
		AccountID:       cfg.R2AccountID,
		AccessKeyID:     cfg.R2AccessKeyID,
		SecretAccessKey: cfg.R2SecretAccessKey,
		BucketName:      cfg.R2BucketName,
		PublicURL:       cfg.R2PublicURL,
		Endpoint:        cfg.R2Endpoint,
		KeyPrefix:       cfg.R2KeyPrefix,
		GatewayURL:      cfg.R2GatewayURL,
		GatewayToken:    cfg.R2GatewayToken,
	})
	if err != nil {
		log.Fatalf("R2 config error: %v", err)
	}
	if r2Client == nil {
		log.Fatal("Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL.")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()

	urlMap := make(map[string]string)

	syncFolder := func(dir, urlPrefix, keySubdir string) {
		entries, err := os.ReadDir(dir)
		if err != nil {
			if os.IsNotExist(err) {
				log.Printf("Skipping missing directory: %s", dir)
				return
			}
			log.Fatalf("Read dir %s: %v", dir, err)
		}

		for _, entry := range entries {
			if entry.IsDir() {
				continue
			}
			name := entry.Name()
			ext := strings.ToLower(filepath.Ext(name))
			contentType, ok := mimeTypes[ext]
			if !ok {
				continue
			}

			localPath := filepath.Join(dir, name)
			oldURL := urlPrefix + "/" + name
			relKey := name
			if keySubdir != "" {
				relKey = keySubdir + "/" + name
			}
			objectKey := r2Client.BuildObjectKey(relKey)
			targetURL := r2Client.PublicURLForKey(objectKey)

			if *dryRun {
				fmt.Printf("[dry-run] %s -> %s (%s)\n", localPath, targetURL, contentType)
				urlMap[oldURL] = targetURL
				continue
			}

			if !*force {
				exists, err := r2Client.HeadObject(ctx, objectKey)
				if err != nil {
					log.Fatalf("HeadObject %s: %v", objectKey, err)
				}
				if exists {
					fmt.Printf("[exists] %s -> %s\n", oldURL, targetURL)
					urlMap[oldURL] = targetURL
					continue
				}
			}

			data, err := os.ReadFile(localPath)
			if err != nil {
				log.Fatalf("ReadFile %s: %v", localPath, err)
			}

			uploadedURL, err := r2Client.PutObject(ctx, objectKey, data, contentType)
			if err != nil {
				log.Fatalf("PutObject %s: %v", objectKey, err)
			}
			fmt.Printf("[uploaded] %s -> %s (%d bytes)\n", oldURL, uploadedURL, len(data))
			urlMap[oldURL] = uploadedURL
		}
	}

	syncFolder(*uploadsDir, "/uploads", "")
	if *includeStatic {
		syncFolder(*staticDir, "/images", "static")
	}

	if !*updateDB && !*initDB {
		fmt.Printf("Done. Mapped %d asset(s). Pass -update-db to rewrite URLs in PostgreSQL.\n", len(urlMap))
		return
	}

	if *dryRun {
		fmt.Printf("[dry-run] Would update matching URLs in database (%s)\n", redactDSN(cfg.DatabaseURL))
		return
	}

	pool, err := db.Connect(ctx, cfg.DatabaseURL, cfg.DBSimpleProtocol)
	if err != nil {
		log.Fatalf("Connect database: %v", err)
	}
	defer pool.Close()

	if *initDB {
		if err := db.RunMigrations(ctx, pool); err != nil {
			log.Fatalf("Run migrations: %v", err)
		}
		if err := db.Seed(ctx, pool, cfg); err != nil {
			log.Fatalf("Seed database: %v", err)
		}
		var adminCount int
		if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE role = 'admin'`).Scan(&adminCount); err == nil {
			fmt.Printf("Database initialized & seeded (admin account(s) present: %d).\n", adminCount)
		}
	}

	if !*updateDB || len(urlMap) == 0 {
		return
	}

	updatedProducts, err := updateProductImages(ctx, pool, urlMap)
	if err != nil {
		log.Fatalf("Update products: %v", err)
	}

	updatedLocations, err := updateLocationImages(ctx, pool, urlMap)
	if err != nil {
		log.Fatalf("Update shop_locations: %v", err)
	}

	fmt.Printf("Database sync complete: updated %d product record(s) and %d shop location(s).\n", updatedProducts, updatedLocations)
}

func updateProductImages(ctx context.Context, pool *pgxpool.Pool, urlMap map[string]string) (int, error) {
	rows, err := pool.Query(ctx, `SELECT id, image_url, gallery_urls FROM products`)
	if err != nil {
		return 0, err
	}
	defer rows.Close()

	type rowUpdate struct {
		id         int
		imageURL   string
		galleryRaw []byte
	}
	var updates []rowUpdate

	for rows.Next() {
		var id int
		var imageURL string
		var galleryRaw []byte
		if err := rows.Scan(&id, &imageURL, &galleryRaw); err != nil {
			return 0, err
		}

		changed := false
		nextImage := imageURL
		if mapped, ok := urlMap[strings.TrimSpace(imageURL)]; ok && mapped != imageURL {
			nextImage = mapped
			changed = true
		}

		var gallery []string
		if len(galleryRaw) > 0 {
			_ = json.Unmarshal(galleryRaw, &gallery)
		}
		for i, u := range gallery {
			if mapped, ok := urlMap[strings.TrimSpace(u)]; ok && mapped != u {
				gallery[i] = mapped
				changed = true
			}
		}

		if changed {
			outGallery, err := json.Marshal(gallery)
			if err != nil {
				return 0, err
			}
			updates = append(updates, rowUpdate{id: id, imageURL: nextImage, galleryRaw: outGallery})
		}
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}

	for _, u := range updates {
		if _, err := pool.Exec(ctx,
			`UPDATE products SET image_url = $1, gallery_urls = $2, updated_at = NOW() WHERE id = $3`,
			u.imageURL, u.galleryRaw, u.id,
		); err != nil {
			return 0, err
		}
	}
	return len(updates), nil
}

func updateLocationImages(ctx context.Context, pool *pgxpool.Pool, urlMap map[string]string) (int, error) {
	var raw []byte
	err := pool.QueryRow(ctx, `SELECT value FROM site_settings WHERE key = 'shop_locations'`).Scan(&raw)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}

	var locations []map[string]any
	if err := json.Unmarshal(raw, &locations); err != nil {
		return 0, err
	}

	updatedCount := 0
	for _, loc := range locations {
		img, _ := loc["image_url"].(string)
		if mapped, ok := urlMap[strings.TrimSpace(img)]; ok && mapped != img {
			loc["image_url"] = mapped
			updatedCount++
		}
	}

	if updatedCount == 0 {
		return 0, nil
	}

	out, err := json.Marshal(locations)
	if err != nil {
		return 0, err
	}
	if _, err := pool.Exec(ctx,
		`UPDATE site_settings SET value = $1, updated_at = NOW() WHERE key = 'shop_locations'`,
		out,
	); err != nil {
		return 0, err
	}
	return updatedCount, nil
}

func redactDSN(dsn string) string {
	u, err := url.Parse(dsn)
	if err != nil {
		return "<database>"
	}
	return u.Redacted()
}
