package handlers

import (
	"context"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/middleware"
	"github.com/ntat/kale-taps-backend/internal/models"
)

type CartHandler struct {
	Pool *pgxpool.Pool
}

func (h *CartHandler) fetchUserCart(ctx context.Context, userID int) ([]models.CartItem, error) {
	rows, err := h.Pool.Query(ctx, `
		SELECT
			c.id, c.user_id, c.product_id, p.slug, p.name, p.sku, p.brand, p.image_url,
			p.price_new, p.price_old, p.condition_availability,
			c.selected_condition, c.quantity, c.created_at, c.updated_at
		FROM cart_items c
		JOIN products p ON p.id = c.product_id
		WHERE c.user_id = $1 AND p.is_active = TRUE
		ORDER BY c.created_at ASC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]models.CartItem, 0)
	for rows.Next() {
		var it models.CartItem
		if err := rows.Scan(
			&it.ID, &it.UserID, &it.ProductID, &it.Slug, &it.Name, &it.SKU, &it.Brand, &it.ImageURL,
			&it.PriceNew, &it.PriceOld, &it.ConditionAvailability,
			&it.SelectedCondition, &it.Quantity, &it.CreatedAt, &it.UpdatedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, it)
	}
	return items, nil
}

func (h *CartHandler) GetCart(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	items, err := h.fetchUserCart(r.Context(), claims.UserID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to fetch cart")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

type addCartItemInput struct {
	ProductID         int    `json:"product_id"`
	SelectedCondition string `json:"selected_condition"`
	Quantity          int    `json:"quantity"`
}

func (h *CartHandler) AddItem(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Please sign in to add tools to your Enquiry Cart")
		return
	}

	var req addCartItemInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	if req.ProductID <= 0 {
		writeError(w, http.StatusBadRequest, "Valid product_id is required")
		return
	}
	if req.Quantity <= 0 {
		req.Quantity = 1
	}
	cond := strings.ToLower(strings.TrimSpace(req.SelectedCondition))
	if cond != "new" && cond != "old" {
		cond = "new"
	}

	var avail string
	var active bool
	err := h.Pool.QueryRow(r.Context(), `SELECT condition_availability, is_active FROM products WHERE id = $1`, req.ProductID).Scan(&avail, &active)
	if err != nil || !active {
		writeError(w, http.StatusNotFound, "Product not found or unavailable")
		return
	}
	if avail == "new" && cond == "old" {
		cond = "new"
	} else if avail == "old" && cond == "new" {
		cond = "old"
	}

	_, err = h.Pool.Exec(r.Context(), `
		INSERT INTO cart_items (user_id, product_id, selected_condition, quantity)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, product_id, selected_condition)
		DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity, updated_at = NOW()
	`, claims.UserID, req.ProductID, cond, req.Quantity)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to add item to cart")
		return
	}

	items, err := h.fetchUserCart(r.Context(), claims.UserID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load updated cart")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

type updateCartItemInput struct {
	ProductID         int    `json:"product_id"`
	SelectedCondition string `json:"selected_condition"`
	NewCondition      string `json:"new_condition"`
	Quantity          *int   `json:"quantity"`
}

func (h *CartHandler) UpdateItem(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var req updateCartItemInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	cond := strings.ToLower(strings.TrimSpace(req.SelectedCondition))
	if cond != "new" && cond != "old" {
		writeError(w, http.StatusBadRequest, "selected_condition must be 'new' or 'old'")
		return
	}

	newCond := strings.ToLower(strings.TrimSpace(req.NewCondition))
	if newCond != "" && newCond != cond {
		if newCond != "new" && newCond != "old" {
			writeError(w, http.StatusBadRequest, "new_condition must be 'new' or 'old'")
			return
		}

		tx, err := h.Pool.Begin(r.Context())
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to update cart item")
			return
		}
		defer tx.Rollback(r.Context())

		var avail string
		if err := tx.QueryRow(r.Context(), `SELECT condition_availability FROM products WHERE id = $1`, req.ProductID).Scan(&avail); err != nil {
			writeError(w, http.StatusNotFound, "Product not found")
			return
		}
		if (avail == "new" && newCond == "old") || (avail == "old" && newCond == "new") {
			writeError(w, http.StatusBadRequest, "Requested condition is not available for this tool")
			return
		}

		var currentQty int
		err = tx.QueryRow(r.Context(), `
			SELECT quantity FROM cart_items
			WHERE user_id = $1 AND product_id = $2 AND selected_condition = $3
		`, claims.UserID, req.ProductID, cond).Scan(&currentQty)
		if err != nil {
			writeError(w, http.StatusNotFound, "Cart item not found")
			return
		}

		_, err = tx.Exec(r.Context(), `
			DELETE FROM cart_items
			WHERE user_id = $1 AND product_id = $2 AND selected_condition = $3
		`, claims.UserID, req.ProductID, cond)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to update cart condition")
			return
		}

		_, err = tx.Exec(r.Context(), `
			INSERT INTO cart_items (user_id, product_id, selected_condition, quantity)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, product_id, selected_condition)
			DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity, updated_at = NOW()
		`, claims.UserID, req.ProductID, newCond, currentQty)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to merge cart item")
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to commit cart update")
			return
		}
	} else if req.Quantity != nil {
		qty := *req.Quantity
		if qty < 1 {
			qty = 1
		}
		_, err := h.Pool.Exec(r.Context(), `
			UPDATE cart_items
			SET quantity = $1, updated_at = NOW()
			WHERE user_id = $2 AND product_id = $3 AND selected_condition = $4
		`, qty, claims.UserID, req.ProductID, cond)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to update cart quantity")
			return
		}
	}

	items, err := h.fetchUserCart(r.Context(), claims.UserID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load updated cart")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *CartHandler) RemoveItem(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	productID, err := parseID(r.PathValue("productId"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid product ID")
		return
	}

	cond := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("condition")))
	if cond == "new" || cond == "old" {
		_, err = h.Pool.Exec(r.Context(), `
			DELETE FROM cart_items
			WHERE user_id = $1 AND product_id = $2 AND selected_condition = $3
		`, claims.UserID, productID, cond)
	} else {
		_, err = h.Pool.Exec(r.Context(), `
			DELETE FROM cart_items
			WHERE user_id = $1 AND product_id = $2
		`, claims.UserID, productID)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to remove cart item")
		return
	}

	items, err := h.fetchUserCart(r.Context(), claims.UserID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load updated cart")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *CartHandler) ClearCart(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	if _, err := h.Pool.Exec(r.Context(), `DELETE FROM cart_items WHERE user_id = $1`, claims.UserID); err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to clear cart")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"items": []models.CartItem{}})
}
