package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/auth"
	"github.com/ntat/kale-taps-backend/internal/middleware"
	"github.com/ntat/kale-taps-backend/internal/models"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	Pool      *pgxpool.Pool
	JWTSecret string
}

type loginRequest struct {
	Identifier string `json:"identifier"` // Accepts User/Admin ID or Email
	AdminID    string `json:"admin_id"`
	Email      string `json:"email"`
	Password   string `json:"password"`
}

type registerRequest struct {
	Name        string `json:"name"`
	Email       string `json:"email"`
	Phone       string `json:"phone"`
	CompanyName string `json:"company_name"`
	City        string `json:"city"`
	UserID      string `json:"user_id"`
	Password    string `json:"password"`
}

func generateCustomerID() string {
	b := make([]byte, 3)
	_, _ = rand.Read(b)
	return fmt.Sprintf("USR-%s", strings.ToUpper(hex.EncodeToString(b)))
}

func generateRandomPassword() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON request body")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.Phone = strings.TrimSpace(req.Phone)
	req.CompanyName = strings.TrimSpace(req.CompanyName)
	req.City = strings.TrimSpace(req.City)
	req.UserID = strings.TrimSpace(req.UserID)

	if req.Name == "" || req.Email == "" || req.Phone == "" || len(req.Password) < 6 {
		writeError(w, http.StatusBadRequest, "Name, email, phone number, and password (min 6 characters) are required")
		return
	}

	if req.UserID == "" {
		req.UserID = generateCustomerID()
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to secure password")
		return
	}

	var user models.User
	err = h.Pool.QueryRow(r.Context(),
		`INSERT INTO users (admin_id, email, name, phone, company_name, city, password_hash, role)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, 'customer')
		 RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at`,
		req.UserID, req.Email, req.Name, req.Phone, req.CompanyName, req.City, string(hash),
	).Scan(
		&user.ID, &user.AdminID, &user.Email, &user.Name,
		&user.Phone, &user.CompanyName, &user.City, &user.Role,
		&user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			writeError(w, http.StatusConflict, "An account with that Email or User ID already exists")
			return
		}
		writeError(w, http.StatusInternalServerError, "Failed to create account")
		return
	}

	token, err := auth.GenerateToken(h.JWTSecret, user.ID, user.AdminID, user.Email, user.Role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to issue access token")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"token": token,
		"user":  user,
	})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON request body")
		return
	}

	ident := strings.TrimSpace(req.Identifier)
	if ident == "" {
		ident = strings.TrimSpace(req.AdminID)
	}
	if ident == "" {
		ident = strings.TrimSpace(req.Email)
	}
	if ident == "" || req.Password == "" {
		writeError(w, http.StatusBadRequest, "User ID / email and password are required")
		return
	}

	var user models.User
	err := h.Pool.QueryRow(r.Context(),
		`SELECT id, admin_id, email, name, phone, company_name, city, password_hash, role, created_at, updated_at
		 FROM users
		 WHERE LOWER(admin_id) = LOWER($1) OR LOWER(email) = LOWER($1)`,
		ident,
	).Scan(
		&user.ID, &user.AdminID, &user.Email, &user.Name,
		&user.Phone, &user.CompanyName, &user.City, &user.PasswordHash,
		&user.Role, &user.CreatedAt, &user.UpdatedAt,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusUnauthorized, "Invalid ID / email or password")
			return
		}
		writeError(w, http.StatusInternalServerError, "Authentication lookup failed")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		writeError(w, http.StatusUnauthorized, "Invalid ID / email or password")
		return
	}

	token, err := auth.GenerateToken(h.JWTSecret, user.ID, user.AdminID, user.Email, user.Role)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to issue access token")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"token": token,
		"user":  user,
	})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var user models.User
	err := h.Pool.QueryRow(r.Context(),
		`SELECT id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
		 FROM users WHERE id = $1`,
		claims.UserID,
	).Scan(
		&user.ID, &user.AdminID, &user.Email, &user.Name,
		&user.Phone, &user.CompanyName, &user.City, &user.Role,
		&user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "User not found")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

type updateMeRequest struct {
	Name        string `json:"name"`
	Email       string `json:"email"`
	Phone       string `json:"phone"`
	CompanyName string `json:"company_name"`
	City        string `json:"city"`
}

func (h *AuthHandler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var req updateMeRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON request body")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.Phone = strings.TrimSpace(req.Phone)
	req.CompanyName = strings.TrimSpace(req.CompanyName)
	req.City = strings.TrimSpace(req.City)

	if req.Name == "" || req.Phone == "" {
		writeError(w, http.StatusBadRequest, "Name and phone number are required")
		return
	}

	var user models.User
	var err error
	if req.Email != "" {
		err = h.Pool.QueryRow(r.Context(),
			`UPDATE users
			 SET name = $1, email = $2, phone = $3, company_name = $4, city = $5, updated_at = NOW()
			 WHERE id = $6
			 RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at`,
			req.Name, req.Email, req.Phone, req.CompanyName, req.City, claims.UserID,
		).Scan(
			&user.ID, &user.AdminID, &user.Email, &user.Name,
			&user.Phone, &user.CompanyName, &user.City, &user.Role,
			&user.CreatedAt, &user.UpdatedAt,
		)
	} else {
		err = h.Pool.QueryRow(r.Context(),
			`UPDATE users
			 SET name = $1, phone = $2, company_name = $3, city = $4, updated_at = NOW()
			 WHERE id = $5
			 RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at`,
			req.Name, req.Phone, req.CompanyName, req.City, claims.UserID,
		).Scan(
			&user.ID, &user.AdminID, &user.Email, &user.Name,
			&user.Phone, &user.CompanyName, &user.City, &user.Role,
			&user.CreatedAt, &user.UpdatedAt,
		)
	}

	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			writeError(w, http.StatusConflict, "Another account already uses that email")
			return
		}
		writeError(w, http.StatusInternalServerError, "Failed to update profile")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

type changePasswordRequest struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

func (h *AuthHandler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	claims, ok := middleware.GetClaims(r)
	if !ok {
		writeError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	var req changePasswordRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	if len(req.NewPassword) < 6 {
		writeError(w, http.StatusBadRequest, "New password must be at least 6 characters")
		return
	}

	var currentHash string
	if err := h.Pool.QueryRow(r.Context(), `SELECT password_hash FROM users WHERE id = $1`, claims.UserID).Scan(&currentHash); err != nil {
		writeError(w, http.StatusNotFound, "User not found")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(req.CurrentPassword)); err != nil {
		writeError(w, http.StatusUnauthorized, "Current password is incorrect")
		return
	}

	newHash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	if _, err := h.Pool.Exec(r.Context(), `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, string(newHash), claims.UserID); err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to update password")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Password updated successfully"})
}
