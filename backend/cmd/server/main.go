package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/db"
	"github.com/ntat/kale-taps-backend/internal/handlers"
	"github.com/ntat/kale-taps-backend/internal/middleware"
	"github.com/ntat/kale-taps-backend/internal/storage"
)

const devDefaultJWTSecret = "ntat-kale-taps-dev-jwt-secret-change-in-production"

func main() {
	cfg := config.Load()

	if cfg.JWTSecret == devDefaultJWTSecret {
		log.Println("WARNING: Using default JWT_SECRET. Set a strong random JWT_SECRET environment variable in production.")
	}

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
		log.Fatalf("Cloudflare R2 config error: %v", err)
	}

	storageMode := "local"
	if r2Client != nil {
		storageMode = "r2"
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, cfg.DatabaseURL, cfg.DBSimpleProtocol)
	if err != nil {
		log.Fatalf("PostgreSQL connection error: %v", err)
	}
	defer pool.Close()

	if err := db.RunMigrations(ctx, pool); err != nil {
		log.Fatalf("Database migration error: %v", err)
	}

	if err := db.Seed(ctx, pool, cfg); err != nil {
		log.Fatalf("Database seed error: %v", err)
	}

	if r2Client == nil {
		if err := os.MkdirAll(cfg.UploadDir, 0755); err != nil {
			log.Fatalf("Upload dir error: %v", err)
		}
	}

	authH := &handlers.AuthHandler{Pool: pool, JWTSecret: cfg.JWTSecret}
	catH := &handlers.CategoryHandler{Pool: pool}
	prodH := &handlers.ProductHandler{Pool: pool}
	enqH := &handlers.EnquiryHandler{Pool: pool, JWTSecret: cfg.JWTSecret, Config: cfg}
	cartH := &handlers.CartHandler{Pool: pool}
	userH := &handlers.UserHandler{Pool: pool}
	setH := &handlers.SettingsHandler{Pool: pool, Config: cfg}
	upH := &handlers.UploadHandler{UploadDir: cfg.UploadDir, R2: r2Client}

	mux := http.NewServeMux()

	// Health
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{
			"status":  "ok",
			"service": "neena-tools-api",
			"storage": storageMode,
		})
	})
	mux.HandleFunc("GET /api/health/ready", func(w http.ResponseWriter, r *http.Request) {
		pingCtx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		w.Header().Set("Content-Type", "application/json")
		if err := pool.Ping(pingCtx); err != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"status":   "degraded",
				"database": "unreachable",
			})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]string{
			"status":   "ready",
			"database": "ok",
			"storage":  storageMode,
		})
	})

	// Public & Optional-Auth routes
	optionalAuth := middleware.OptionalAuth(cfg.JWTSecret)
	mux.HandleFunc("POST /api/auth/register", authH.Register)
	mux.HandleFunc("POST /api/auth/login", authH.Login)
	mux.HandleFunc("GET /api/categories", catH.List)
	mux.HandleFunc("GET /api/products", prodH.List)
	mux.HandleFunc("GET /api/products/{idOrSlug}", prodH.Get)
	mux.Handle("POST /api/enquiries", optionalAuth(http.HandlerFunc(enqH.Create)))
	mux.HandleFunc("GET /api/settings", setH.GetAll)

	// Uploaded images
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir(cfg.UploadDir))))

	// Authenticated user routes
	requireAuth := middleware.RequireAuth(cfg.JWTSecret)
	mux.Handle("GET /api/auth/me", requireAuth(http.HandlerFunc(authH.Me)))
	mux.Handle("PUT /api/auth/me", requireAuth(http.HandlerFunc(authH.UpdateMe)))
	mux.Handle("POST /api/auth/change-password", requireAuth(http.HandlerFunc(authH.ChangePassword)))

	mux.Handle("GET /api/cart", requireAuth(http.HandlerFunc(cartH.GetCart)))
	mux.Handle("POST /api/cart/items", requireAuth(http.HandlerFunc(cartH.AddItem)))
	mux.Handle("PUT /api/cart/items", requireAuth(http.HandlerFunc(cartH.UpdateItem)))
	mux.Handle("DELETE /api/cart/items/{productId}", requireAuth(http.HandlerFunc(cartH.RemoveItem)))
	mux.Handle("DELETE /api/cart", requireAuth(http.HandlerFunc(cartH.ClearCart)))

	// Admin-protected routes
	requireAdmin := middleware.RequireAdmin(cfg.JWTSecret)
	protect := func(h http.HandlerFunc) http.Handler {
		return requireAdmin(h)
	}

	mux.Handle("GET /api/admin/users", protect(userH.List))
	mux.Handle("PUT /api/admin/users/{id}", protect(userH.Update))
	mux.Handle("DELETE /api/admin/users/{id}", protect(userH.Delete))

	mux.Handle("POST /api/admin/categories", protect(catH.CreateCategory))
	mux.Handle("PUT /api/admin/categories/{id}", protect(catH.UpdateCategory))
	mux.Handle("DELETE /api/admin/categories/{id}", protect(catH.DeleteCategory))

	mux.Handle("POST /api/admin/subcategories", protect(catH.CreateSubcategory))
	mux.Handle("PUT /api/admin/subcategories/{id}", protect(catH.UpdateSubcategory))
	mux.Handle("DELETE /api/admin/subcategories/{id}", protect(catH.DeleteSubcategory))

	mux.Handle("POST /api/admin/products", protect(prodH.Create))
	mux.Handle("PUT /api/admin/products/{id}", protect(prodH.Update))
	mux.Handle("DELETE /api/admin/products/{id}", protect(prodH.Delete))

	mux.Handle("GET /api/admin/enquiries", protect(enqH.List))
	mux.Handle("PATCH /api/admin/enquiries/{id}", protect(enqH.UpdateStatus))

	mux.Handle("PUT /api/admin/settings/{key}", protect(setH.Update))
	mux.Handle("GET /api/admin/whatsapp-settings", protect(setH.GetWhatsAppSettings))
	mux.Handle("PUT /api/admin/whatsapp-settings", protect(setH.UpdateWhatsAppSettings))
	mux.Handle("POST /api/admin/whatsapp-test", protect(setH.TestWhatsApp))
	mux.Handle("POST /api/admin/upload", protect(upH.UploadImage))

	handler := middleware.CORS(cfg.AllowedOrigin)(mux)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Neena Tools & Traders (Kale Taps) Go API listening on :%s (storage=%s)", cfg.Port, storageMode)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server failed: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}
