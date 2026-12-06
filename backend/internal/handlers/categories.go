package handlers

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/models"
)

type CategoryHandler struct {
	Pool *pgxpool.Pool
}

func (h *CategoryHandler) List(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	rows, err := h.Pool.Query(ctx, `
		SELECT c.id, c.name, c.slug, c.description, c.tool_type, c.sort_order, c.created_at,
		       COUNT(p.id) FILTER (WHERE p.is_active = true) AS product_count
		FROM categories c
		LEFT JOIN products p ON p.category_id = c.id
		GROUP BY c.id
		ORDER BY c.sort_order ASC, c.name ASC
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load categories")
		return
	}
	defer rows.Close()

	categories := make([]models.Category, 0)
	catIndex := make(map[int]int)
	for rows.Next() {
		var c models.Category
		if err := rows.Scan(&c.ID, &c.Name, &c.Slug, &c.Description, &c.ToolType, &c.SortOrder, &c.CreatedAt, &c.ProductCount); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan category")
			return
		}
		c.Subcategories = make([]models.Subcategory, 0)
		catIndex[c.ID] = len(categories)
		categories = append(categories, c)
	}

	subRows, err := h.Pool.Query(ctx, `
		SELECT s.id, s.category_id, s.name, s.slug, s.description, s.sort_order, s.created_at,
		       COUNT(p.id) FILTER (WHERE p.is_active = true) AS product_count
		FROM subcategories s
		LEFT JOIN products p ON p.subcategory_id = s.id
		GROUP BY s.id
		ORDER BY s.sort_order ASC, s.name ASC
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load subcategories")
		return
	}
	defer subRows.Close()

	for subRows.Next() {
		var s models.Subcategory
		if err := subRows.Scan(&s.ID, &s.CategoryID, &s.Name, &s.Slug, &s.Description, &s.SortOrder, &s.CreatedAt, &s.ProductCount); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan subcategory")
			return
		}
		if idx, ok := catIndex[s.CategoryID]; ok {
			categories[idx].Subcategories = append(categories[idx].Subcategories, s)
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{"categories": categories})
}

type categoryInput struct {
	Name        string `json:"name"`
	Slug        string `json:"slug"`
	Description string `json:"description"`
	ToolType    string `json:"tool_type"`
	SortOrder   int    `json:"sort_order"`
}

func (h *CategoryHandler) CreateCategory(w http.ResponseWriter, r *http.Request) {
	var req categoryInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		writeError(w, http.StatusBadRequest, "Category name is required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}
	if req.ToolType == "" {
		req.ToolType = "tap"
	}

	var cat models.Category
	err := h.Pool.QueryRow(r.Context(), `
		INSERT INTO categories (name, slug, description, tool_type, sort_order)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, name, slug, description, tool_type, sort_order, created_at
	`, req.Name, req.Slug, req.Description, req.ToolType, req.SortOrder).Scan(
		&cat.ID, &cat.Name, &cat.Slug, &cat.Description, &cat.ToolType, &cat.SortOrder, &cat.CreatedAt,
	)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			catSlug := fmt.Sprintf("%s-%d", req.Slug, time.Now().Unix()%10000)
			err = h.Pool.QueryRow(r.Context(), `
				INSERT INTO categories (name, slug, description, tool_type, sort_order)
				VALUES ($1, $2, $3, $4, $5)
				RETURNING id, name, slug, description, tool_type, sort_order, created_at
			`, req.Name, catSlug, req.Description, req.ToolType, req.SortOrder).Scan(
				&cat.ID, &cat.Name, &cat.Slug, &cat.Description, &cat.ToolType, &cat.SortOrder, &cat.CreatedAt,
			)
		}
		if err != nil {
			writeError(w, http.StatusBadRequest, "Could not create category: "+err.Error())
			return
		}
	}
	cat.Subcategories = []models.Subcategory{}
	writeJSON(w, http.StatusCreated, map[string]any{"category": cat})
}

func (h *CategoryHandler) UpdateCategory(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid category ID")
		return
	}
	var req categoryInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		writeError(w, http.StatusBadRequest, "Category name is required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}
	if req.ToolType == "" {
		req.ToolType = "tap"
	}

	var cat models.Category
	err = h.Pool.QueryRow(r.Context(), `
		UPDATE categories
		SET name = $1, slug = $2, description = $3, tool_type = $4, sort_order = $5
		WHERE id = $6
		RETURNING id, name, slug, description, tool_type, sort_order, created_at
	`, req.Name, req.Slug, req.Description, req.ToolType, req.SortOrder, id).Scan(
		&cat.ID, &cat.Name, &cat.Slug, &cat.Description, &cat.ToolType, &cat.SortOrder, &cat.CreatedAt,
	)
	if err != nil {
		writeError(w, http.StatusNotFound, "Category not found or duplicate slug")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"category": cat})
}

func (h *CategoryHandler) DeleteCategory(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid category ID")
		return
	}

	var prodCount int
	if err := h.Pool.QueryRow(r.Context(), `SELECT COUNT(*) FROM products WHERE category_id = $1`, id).Scan(&prodCount); err == nil && prodCount > 0 {
		writeError(w, http.StatusConflict, "Cannot delete category that still has products. Move or delete those products first.")
		return
	}

	tag, err := h.Pool.Exec(r.Context(), `DELETE FROM categories WHERE id = $1`, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to delete category")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Category not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Category deleted"})
}

type subcategoryInput struct {
	CategoryID  int    `json:"category_id"`
	Name        string `json:"name"`
	Slug        string `json:"slug"`
	Description string `json:"description"`
	SortOrder   int    `json:"sort_order"`
}

func (h *CategoryHandler) CreateSubcategory(w http.ResponseWriter, r *http.Request) {
	var req subcategoryInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.CategoryID <= 0 || req.Name == "" {
		writeError(w, http.StatusBadRequest, "Valid category_id and subcategory name are required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}

	var sub models.Subcategory
	err := h.Pool.QueryRow(r.Context(), `
		INSERT INTO subcategories (category_id, name, slug, description, sort_order)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, category_id, name, slug, description, sort_order, created_at
	`, req.CategoryID, req.Name, req.Slug, req.Description, req.SortOrder).Scan(
		&sub.ID, &sub.CategoryID, &sub.Name, &sub.Slug, &sub.Description, &sub.SortOrder, &sub.CreatedAt,
	)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			subSlug := fmt.Sprintf("%s-%d", req.Slug, time.Now().Unix()%10000)
			err = h.Pool.QueryRow(r.Context(), `
				INSERT INTO subcategories (category_id, name, slug, description, sort_order)
				VALUES ($1, $2, $3, $4, $5)
				RETURNING id, category_id, name, slug, description, sort_order, created_at
			`, req.CategoryID, req.Name, subSlug, req.Description, req.SortOrder).Scan(
				&sub.ID, &sub.CategoryID, &sub.Name, &sub.Slug, &sub.Description, &sub.SortOrder, &sub.CreatedAt,
			)
		}
		if err != nil {
			writeError(w, http.StatusBadRequest, "Could not create subcategory: "+err.Error())
			return
		}
	}
	writeJSON(w, http.StatusCreated, map[string]any{"subcategory": sub})
}

func (h *CategoryHandler) UpdateSubcategory(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid subcategory ID")
		return
	}
	var req subcategoryInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.CategoryID <= 0 || req.Name == "" {
		writeError(w, http.StatusBadRequest, "Valid category_id and subcategory name are required")
		return
	}
	if req.Slug == "" {
		req.Slug = slugify(req.Name)
	} else {
		req.Slug = slugify(req.Slug)
	}

	var sub models.Subcategory
	err = h.Pool.QueryRow(r.Context(), `
		UPDATE subcategories
		SET category_id = $1, name = $2, slug = $3, description = $4, sort_order = $5
		WHERE id = $6
		RETURNING id, category_id, name, slug, description, sort_order, created_at
	`, req.CategoryID, req.Name, req.Slug, req.Description, req.SortOrder, id).Scan(
		&sub.ID, &sub.CategoryID, &sub.Name, &sub.Slug, &sub.Description, &sub.SortOrder, &sub.CreatedAt,
	)
	if err != nil {
		writeError(w, http.StatusNotFound, "Subcategory not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"subcategory": sub})
}

func (h *CategoryHandler) DeleteSubcategory(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid subcategory ID")
		return
	}

	tag, err := h.Pool.Exec(r.Context(), `DELETE FROM subcategories WHERE id = $1`, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to delete subcategory")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Subcategory not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Subcategory deleted"})
}
