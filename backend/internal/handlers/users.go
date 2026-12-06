package handlers

import (
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/middleware"
	"github.com/ntat/kale-taps-backend/internal/models"
	"golang.org/x/crypto/bcrypt"
)

type UserHandler struct {
	Pool *pgxpool.Pool
}

type AdminUserView struct {
	models.User
	EnquiryCount int `json:"enquiry_count"`
	CartCount    int `json:"cart_count"`
}

func (h *UserHandler) List(w http.ResponseWriter, r *http.Request) {
	rows, err := h.Pool.Query(r.Context(), `
		SELECT
			u.id, u.admin_id, u.email, u.name, u.phone, u.company_name, u.city, u.role, u.created_at, u.updated_at,
			(SELECT COUNT(*) FROM enquiries e WHERE e.user_id = u.id) AS enquiry_count,
			(SELECT COALESCE(SUM(c.quantity), 0) FROM cart_items c WHERE c.user_id = u.id) AS cart_count
		FROM users u
		ORDER BY u.created_at DESC
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to list users")
		return
	}
	defer rows.Close()

	users := make([]AdminUserView, 0)
	for rows.Next() {
		var u AdminUserView
		if err := rows.Scan(
			&u.ID, &u.AdminID, &u.Email, &u.Name, &u.Phone, &u.CompanyName, &u.City,
			&u.Role, &u.CreatedAt, &u.UpdatedAt, &u.EnquiryCount, &u.CartCount,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan user")
			return
		}
		users = append(users, u)
	}

	writeJSON(w, http.StatusOK, map[string]any{"users": users})
}

type adminUpdateUserInput struct {
	AdminID     string `json:"admin_id"`
	Email       string `json:"email"`
	Name        string `json:"name"`
	Phone       string `json:"phone"`
	CompanyName string `json:"company_name"`
	City        string `json:"city"`
	Role        string `json:"role"`
	NewPassword string `json:"new_password"`
}

func (h *UserHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid user ID")
		return
	}

	var req adminUpdateUserInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	req.AdminID = strings.TrimSpace(req.AdminID)
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.Name = strings.TrimSpace(req.Name)
	req.Phone = strings.TrimSpace(req.Phone)
	req.CompanyName = strings.TrimSpace(req.CompanyName)
	req.City = strings.TrimSpace(req.City)
	req.Role = strings.TrimSpace(strings.ToLower(req.Role))

	if req.Name == "" || req.Email == "" || req.AdminID == "" {
		writeError(w, http.StatusBadRequest, "User ID, name, and email are required")
		return
	}
	if req.Role != "customer" && req.Role != "admin" {
		writeError(w, http.StatusBadRequest, "Role must be 'customer' or 'admin'")
		return
	}

	if claims, ok := middleware.GetClaims(r); ok && claims.UserID == id && req.Role != "admin" {
		writeError(w, http.StatusBadRequest, "You cannot remove your own admin role")
		return
	}

	if req.NewPassword != "" && len(req.NewPassword) < 6 {
		writeError(w, http.StatusBadRequest, "New password must be at least 6 characters")
		return
	}

	var updated AdminUserView
	var queryErr error
	if req.NewPassword != "" {
		hash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to hash password")
			return
		}
		queryErr = h.Pool.QueryRow(r.Context(), `
			UPDATE users
			SET admin_id = $1, email = $2, name = $3, phone = $4, company_name = $5, city = $6, role = $7, password_hash = $8, updated_at = $9
			WHERE id = $10
			RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
		`, req.AdminID, req.Email, req.Name, req.Phone, req.CompanyName, req.City, req.Role, string(hash), time.Now(), id).Scan(
			&updated.ID, &updated.AdminID, &updated.Email, &updated.Name, &updated.Phone,
			&updated.CompanyName, &updated.City, &updated.Role, &updated.CreatedAt, &updated.UpdatedAt,
		)
	} else {
		queryErr = h.Pool.QueryRow(r.Context(), `
			UPDATE users
			SET admin_id = $1, email = $2, name = $3, phone = $4, company_name = $5, city = $6, role = $7, updated_at = $8
			WHERE id = $9
			RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
		`, req.AdminID, req.Email, req.Name, req.Phone, req.CompanyName, req.City, req.Role, time.Now(), id).Scan(
			&updated.ID, &updated.AdminID, &updated.Email, &updated.Name, &updated.Phone,
			&updated.CompanyName, &updated.City, &updated.Role, &updated.CreatedAt, &updated.UpdatedAt,
		)
	}

	if queryErr != nil {
		if strings.Contains(queryErr.Error(), "duplicate key") {
			writeError(w, http.StatusConflict, "Another user already has that Email or User ID")
			return
		}
		if strings.Contains(queryErr.Error(), "no rows") {
			writeError(w, http.StatusNotFound, "User not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "Failed to update user")
		return
	}

	_ = h.Pool.QueryRow(r.Context(), `
		SELECT
			(SELECT COUNT(*) FROM enquiries WHERE user_id = $1),
			(SELECT COALESCE(SUM(quantity), 0) FROM cart_items WHERE user_id = $1)
	`, id).Scan(&updated.EnquiryCount, &updated.CartCount)

	writeJSON(w, http.StatusOK, map[string]any{"user": updated})
}

func (h *UserHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid user ID")
		return
	}

	if claims, ok := middleware.GetClaims(r); ok && claims.UserID == id {
		writeError(w, http.StatusBadRequest, "You cannot delete your own active account")
		return
	}

	tag, err := h.Pool.Exec(r.Context(), `DELETE FROM users WHERE id = $1`, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to delete user")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "User not found")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "User deleted"})
}
