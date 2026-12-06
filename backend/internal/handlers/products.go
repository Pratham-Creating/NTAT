package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/models"
)

type ProductHandler struct {
	Pool *pgxpool.Pool
}

func (h *ProductHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	categoryParam := strings.TrimSpace(q.Get("category"))
	subcategoryParam := strings.TrimSpace(q.Get("subcategory"))
	search := strings.TrimSpace(q.Get("search"))
	condition := strings.TrimSpace(q.Get("condition"))
	featured := strings.TrimSpace(q.Get("featured"))
	includeInactive := q.Get("include_inactive") == "true"

	var clauses []string
	var args []any
	argIdx := 1

	if !includeInactive {
		clauses = append(clauses, "p.is_active = true")
	}

	if categoryParam != "" {
		if cid, err := strconv.Atoi(categoryParam); err == nil {
			clauses = append(clauses, fmt.Sprintf("p.category_id = $%d", argIdx))
			args = append(args, cid)
		} else {
			clauses = append(clauses, fmt.Sprintf("c.slug = $%d", argIdx))
			args = append(args, categoryParam)
		}
		argIdx++
	}

	if subcategoryParam != "" {
		if sid, err := strconv.Atoi(subcategoryParam); err == nil {
			clauses = append(clauses, fmt.Sprintf("p.subcategory_id = $%d", argIdx))
			args = append(args, sid)
		} else {
			clauses = append(clauses, fmt.Sprintf("s.slug = $%d", argIdx))
			args = append(args, subcategoryParam)
		}
		argIdx++
	}

	if condition == "new" || condition == "old" {
		clauses = append(clauses, fmt.Sprintf("(p.condition_availability = $%d OR p.condition_availability = 'both')", argIdx))
		args = append(args, condition)
		argIdx++
	}

	if featured == "true" {
		clauses = append(clauses, "p.is_featured = true")
	}

	if search != "" {
		clauses = append(clauses, fmt.Sprintf("(p.name ILIKE $%d OR p.sku ILIKE $%d OR p.brand ILIKE $%d OR p.short_description ILIKE $%d)", argIdx, argIdx, argIdx, argIdx))
		args = append(args, "%"+search+"%")
		argIdx++
	}

	whereSQL := ""
	if len(clauses) > 0 {
		whereSQL = "WHERE " + strings.Join(clauses, " AND ")
	}

	query := fmt.Sprintf(`
		SELECT p.id, p.category_id, c.name, c.slug, p.subcategory_id, COALESCE(s.name, ''), COALESCE(s.slug, ''),
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description, p.image_url,
		       p.gallery_urls, p.price_new, p.price_old, p.condition_availability, p.specs,
		       p.is_featured, p.is_active, p.created_at, p.updated_at
		FROM products p
		JOIN categories c ON c.id = p.category_id
		LEFT JOIN subcategories s ON s.id = p.subcategory_id
		%s
		ORDER BY p.is_featured DESC, p.created_at DESC, p.id DESC
	`, whereSQL)

	rows, err := h.Pool.Query(r.Context(), query, args...)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to query products")
		return
	}
	defer rows.Close()

	products := make([]models.Product, 0)
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to parse product record")
			return
		}
		products = append(products, p)
	}

	writeJSON(w, http.StatusOK, map[string]any{"products": products})
}

func (h *ProductHandler) Get(w http.ResponseWriter, r *http.Request) {
	idOrSlug := strings.TrimSpace(r.PathValue("idOrSlug"))
	if idOrSlug == "" {
		writeError(w, http.StatusBadRequest, "Product identifier is required")
		return
	}

	var whereClause string
	var arg any
	if id, err := strconv.Atoi(idOrSlug); err == nil {
		whereClause = "p.id = $1"
		arg = id
	} else {
		whereClause = "p.slug = $1"
		arg = idOrSlug
	}

	query := fmt.Sprintf(`
		SELECT p.id, p.category_id, c.name, c.slug, p.subcategory_id, COALESCE(s.name, ''), COALESCE(s.slug, ''),
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description, p.image_url,
		       p.gallery_urls, p.price_new, p.price_old, p.condition_availability, p.specs,
		       p.is_featured, p.is_active, p.created_at, p.updated_at
		FROM products p
		JOIN categories c ON c.id = p.category_id
		LEFT JOIN subcategories s ON s.id = p.subcategory_id
		WHERE %s
	`, whereClause)

	row := h.Pool.QueryRow(r.Context(), query, arg)
	p, err := scanProduct(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "Product not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "Failed to load product")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"product": p})
}

type productInput struct {
	CategoryID            int               `json:"category_id"`
	SubcategoryID         *int              `json:"subcategory_id"`
	Name                  string            `json:"name"`
	Slug                  string            `json:"slug"`
	SKU                   string            `json:"sku"`
	Brand                 string            `json:"brand"`
	ShortDescription      string            `json:"short_description"`
	Description           string            `json:"description"`
	ImageURL              string            `json:"image_url"`
	GalleryURLs           []string          `json:"gallery_urls"`
	PriceNew              float64           `json:"price_new"`
	PriceOld              float64           `json:"price_old"`
	ConditionAvailability string            `json:"condition_availability"`
	Specs                 map[string]string `json:"specs"`
	IsFeatured            bool              `json:"is_featured"`
	IsActive              *bool             `json:"is_active"`
}

func (h *ProductHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req productInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.SKU = strings.TrimSpace(req.SKU)
	if req.CategoryID <= 0 || req.Name == "" {
		writeError(w, http.StatusBadRequest, "category_id and product name are required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}
	if req.SKU == "" {
		req.SKU = fmt.Sprintf("KT-%d", time.Now().Unix()%1000000)
	}
	if req.ConditionAvailability != "new" && req.ConditionAvailability != "old" && req.ConditionAvailability != "both" {
		req.ConditionAvailability = "both"
	}
	if req.GalleryURLs == nil {
		req.GalleryURLs = []string{}
	}
	if req.Specs == nil {
		req.Specs = map[string]string{}
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	galleryJSON, _ := json.Marshal(req.GalleryURLs)
	specsJSON, _ := json.Marshal(req.Specs)

	var newID int
	err := h.Pool.QueryRow(r.Context(), `
		INSERT INTO products (
			category_id, subcategory_id, name, slug, sku, brand,
			short_description, description, image_url, gallery_urls,
			price_new, price_old, condition_availability, specs, is_featured, is_active
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
		RETURNING id
	`, req.CategoryID, req.SubcategoryID, req.Name, req.Slug, req.SKU, req.Brand,
		req.ShortDescription, req.Description, req.ImageURL, galleryJSON,
		req.PriceNew, req.PriceOld, req.ConditionAvailability, specsJSON, req.IsFeatured, isActive,
	).Scan(&newID)
	if err != nil && strings.Contains(err.Error(), "duplicate key") {
		req.Slug = fmt.Sprintf("%s-%d", req.Slug, time.Now().Unix()%10000)
		err = h.Pool.QueryRow(r.Context(), `
			INSERT INTO products (
				category_id, subcategory_id, name, slug, sku, brand,
				short_description, description, image_url, gallery_urls,
				price_new, price_old, condition_availability, specs, is_featured, is_active
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
			RETURNING id
		`, req.CategoryID, req.SubcategoryID, req.Name, req.Slug, req.SKU, req.Brand,
			req.ShortDescription, req.Description, req.ImageURL, galleryJSON,
			req.PriceNew, req.PriceOld, req.ConditionAvailability, specsJSON, req.IsFeatured, isActive,
		).Scan(&newID)
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, "Failed to create product: "+err.Error())
		return
	}

	r.SetPathValue("idOrSlug", strconv.Itoa(newID))
	// Fetch created product
	row := h.Pool.QueryRow(r.Context(), `
		SELECT p.id, p.category_id, c.name, c.slug, p.subcategory_id, COALESCE(s.name, ''), COALESCE(s.slug, ''),
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description, p.image_url,
		       p.gallery_urls, p.price_new, p.price_old, p.condition_availability, p.specs,
		       p.is_featured, p.is_active, p.created_at, p.updated_at
		FROM products p
		JOIN categories c ON c.id = p.category_id
		LEFT JOIN subcategories s ON s.id = p.subcategory_id
		WHERE p.id = $1
	`, newID)
	p, err := scanProduct(row)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Created product but failed to reload")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"product": p})
}

func (h *ProductHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid product ID")
		return
	}

	var req productInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.SKU = strings.TrimSpace(req.SKU)
	if req.CategoryID <= 0 || req.Name == "" {
		writeError(w, http.StatusBadRequest, "category_id and product name are required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}
	if req.ConditionAvailability != "new" && req.ConditionAvailability != "old" && req.ConditionAvailability != "both" {
		req.ConditionAvailability = "both"
	}
	if req.GalleryURLs == nil {
		req.GalleryURLs = []string{}
	}
	if req.Specs == nil {
		req.Specs = map[string]string{}
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	galleryJSON, _ := json.Marshal(req.GalleryURLs)
	specsJSON, _ := json.Marshal(req.Specs)

	tag, err := h.Pool.Exec(r.Context(), `
		UPDATE products
		SET category_id = $1, subcategory_id = $2, name = $3, slug = $4, sku = $5, brand = $6,
		    short_description = $7, description = $8, image_url = $9, gallery_urls = $10,
		    price_new = $11, price_old = $12, condition_availability = $13, specs = $14,
		    is_featured = $15, is_active = $16, updated_at = NOW()
		WHERE id = $17
	`, req.CategoryID, req.SubcategoryID, req.Name, req.Slug, req.SKU, req.Brand,
		req.ShortDescription, req.Description, req.ImageURL, galleryJSON,
		req.PriceNew, req.PriceOld, req.ConditionAvailability, specsJSON,
		req.IsFeatured, isActive, id,
	)
	if err != nil {
		writeError(w, http.StatusBadRequest, "Failed to update product: "+err.Error())
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Product not found")
		return
	}

	row := h.Pool.QueryRow(r.Context(), `
		SELECT p.id, p.category_id, c.name, c.slug, p.subcategory_id, COALESCE(s.name, ''), COALESCE(s.slug, ''),
		       p.name, p.slug, p.sku, p.brand, p.short_description, p.description, p.image_url,
		       p.gallery_urls, p.price_new, p.price_old, p.condition_availability, p.specs,
		       p.is_featured, p.is_active, p.created_at, p.updated_at
		FROM products p
		JOIN categories c ON c.id = p.category_id
		LEFT JOIN subcategories s ON s.id = p.subcategory_id
		WHERE p.id = $1
	`, id)
	p, err := scanProduct(row)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Updated product but failed to reload")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"product": p})
}

func (h *ProductHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid product ID")
		return
	}
	tag, err := h.Pool.Exec(r.Context(), `DELETE FROM products WHERE id = $1`, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to delete product")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Product not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Product deleted"})
}

type scanner interface {
	Scan(dest ...any) error
}

func scanProduct(row scanner) (models.Product, error) {
	var p models.Product
	var galleryRaw, specsRaw []byte
	err := row.Scan(
		&p.ID, &p.CategoryID, &p.CategoryName, &p.CategorySlug,
		&p.SubcategoryID, &p.SubcategoryName, &p.SubcategorySlug,
		&p.Name, &p.Slug, &p.SKU, &p.Brand, &p.ShortDescription, &p.Description, &p.ImageURL,
		&galleryRaw, &p.PriceNew, &p.PriceOld, &p.ConditionAvailability, &specsRaw,
		&p.IsFeatured, &p.IsActive, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		return p, err
	}
	_ = json.Unmarshal(galleryRaw, &p.GalleryURLs)
	if p.GalleryURLs == nil {
		p.GalleryURLs = []string{}
	}
	_ = json.Unmarshal(specsRaw, &p.Specs)
	if p.Specs == nil {
		p.Specs = map[string]string{}
	}
	return p, nil
}
