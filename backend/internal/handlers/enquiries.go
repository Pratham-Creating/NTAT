package handlers

import (
	"context"
	"errors"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/auth"
	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/middleware"
	"github.com/ntat/kale-taps-backend/internal/models"
	"github.com/ntat/kale-taps-backend/internal/whatsapp"
	"golang.org/x/crypto/bcrypt"
)

type EnquiryHandler struct {
	Pool      *pgxpool.Pool
	JWTSecret string
	Config    config.Config
}

type enquiryItemInput struct {
	ProductID         *int    `json:"product_id"`
	ProductName       string  `json:"product_name"`
	ProductSKU        string  `json:"product_sku"`
	SelectedCondition string  `json:"selected_condition"`
	Quantity          int     `json:"quantity"`
	QuotedUnitPrice   float64 `json:"quoted_unit_price"`
}

type createEnquiryInput struct {
	EnquiryType  string             `json:"enquiry_type"` // "single", "cart", "general"
	CustomerName string             `json:"customer_name"`
	CompanyName  string             `json:"company_name"`
	Phone        string             `json:"phone"`
	Email        string             `json:"email"`
	City         string             `json:"city"`
	Message      string             `json:"message"`
	Password     string             `json:"password"`
	Items        []enquiryItemInput `json:"items"`
}

func (h *EnquiryHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req createEnquiryInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	req.CustomerName = strings.TrimSpace(req.CustomerName)
	req.CompanyName = strings.TrimSpace(req.CompanyName)
	req.Phone = strings.TrimSpace(req.Phone)
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.City = strings.TrimSpace(req.City)
	req.Message = strings.TrimSpace(req.Message)

	if req.EnquiryType != "single" && req.EnquiryType != "cart" && req.EnquiryType != "general" {
		if len(req.Items) > 1 {
			req.EnquiryType = "cart"
		} else if len(req.Items) == 1 {
			req.EnquiryType = "single"
		} else {
			req.EnquiryType = "general"
		}
	}

	if (req.EnquiryType == "single" || req.EnquiryType == "cart") && len(req.Items) == 0 {
		writeError(w, http.StatusBadRequest, "At least one tool item is required for a product enquiry")
		return
	}

	for i := range req.Items {
		cond := strings.ToLower(strings.TrimSpace(req.Items[i].SelectedCondition))
		if cond != "new" && cond != "old" {
			cond = "new"
		}
		req.Items[i].SelectedCondition = cond
		if req.Items[i].Quantity <= 0 {
			req.Items[i].Quantity = 1
		}
		req.Items[i].ProductName = strings.TrimSpace(req.Items[i].ProductName)
		if req.Items[i].ProductName == "" {
			writeError(w, http.StatusBadRequest, "Each enquiry item must include product_name")
			return
		}
	}

	claims, isAuth := middleware.GetClaims(r)

	tx, err := h.Pool.Begin(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to start enquiry transaction")
		return
	}
	defer tx.Rollback(r.Context())

	var activeUser *models.User
	var issuedToken string
	accountCreated := false

	if isAuth {
		var u models.User
		err := tx.QueryRow(r.Context(), `
			SELECT id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
			FROM users WHERE id = $1
		`, claims.UserID).Scan(
			&u.ID, &u.AdminID, &u.Email, &u.Name,
			&u.Phone, &u.CompanyName, &u.City, &u.Role,
			&u.CreatedAt, &u.UpdatedAt,
		)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusInternalServerError, "Failed to load user profile")
			return
		}
		if err == nil {
			if req.CustomerName == "" {
				req.CustomerName = u.Name
			}
			if req.Phone == "" {
				req.Phone = u.Phone
			}
			if req.Email == "" {
				req.Email = u.Email
			}
			if req.CompanyName == "" {
				req.CompanyName = u.CompanyName
			}
			if req.City == "" {
				req.City = u.City
			}

			if req.CustomerName == "" || req.Phone == "" {
				writeError(w, http.StatusBadRequest, "Customer name and phone number are required")
				return
			}

			// Persist missing contact details onto the signed-in user's account once.
			needProfileSync := (u.Phone == "" && req.Phone != "") ||
				(u.CompanyName == "" && req.CompanyName != "") ||
				(u.City == "" && req.City != "") ||
				(u.Name == "" && req.CustomerName != "")
			if needProfileSync {
				newName := u.Name
				if newName == "" {
					newName = req.CustomerName
				}
				newPhone := u.Phone
				if newPhone == "" {
					newPhone = req.Phone
				}
				newCompany := u.CompanyName
				if newCompany == "" {
					newCompany = req.CompanyName
				}
				newCity := u.City
				if newCity == "" {
					newCity = req.City
				}
				_ = tx.QueryRow(r.Context(), `
					UPDATE users
					SET name = $1, phone = $2, company_name = $3, city = $4, updated_at = NOW()
					WHERE id = $5
					RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
				`, newName, newPhone, newCompany, newCity, u.ID).Scan(
					&u.ID, &u.AdminID, &u.Email, &u.Name,
					&u.Phone, &u.CompanyName, &u.City, &u.Role,
					&u.CreatedAt, &u.UpdatedAt,
				)
			}
			activeUser = &u
		}
	}

	if activeUser == nil {
		if req.CustomerName == "" || req.Phone == "" {
			writeError(w, http.StatusBadRequest, "Customer name and phone number are required")
			return
		}
		if req.Email == "" {
			writeError(w, http.StatusBadRequest, "Email address is required to create your account and send the enquiry")
			return
		}

		var existing models.User
		err := tx.QueryRow(r.Context(), `
			SELECT id, admin_id, email, name, phone, company_name, city, password_hash, role, created_at, updated_at
			FROM users WHERE LOWER(email) = LOWER($1)
		`, req.Email).Scan(
			&existing.ID, &existing.AdminID, &existing.Email, &existing.Name,
			&existing.Phone, &existing.CompanyName, &existing.City, &existing.PasswordHash,
			&existing.Role, &existing.CreatedAt, &existing.UpdatedAt,
		)

		if err == nil {
			// Account already exists: allow sign-in if matching password was provided, else prompt sign-in.
			if req.Password != "" && bcrypt.CompareHashAndPassword([]byte(existing.PasswordHash), []byte(req.Password)) == nil {
				if existing.Phone == "" && req.Phone != "" {
					_ = tx.QueryRow(r.Context(), `
						UPDATE users
						SET phone = $1,
						    company_name = CASE WHEN company_name = '' THEN $2 ELSE company_name END,
						    city = CASE WHEN city = '' THEN $3 ELSE city END,
						    updated_at = NOW()
						WHERE id = $4
						RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
					`, req.Phone, req.CompanyName, req.City, existing.ID).Scan(
						&existing.ID, &existing.AdminID, &existing.Email, &existing.Name,
						&existing.Phone, &existing.CompanyName, &existing.City, &existing.Role,
						&existing.CreatedAt, &existing.UpdatedAt,
					)
				}
				tok, tokErr := auth.GenerateToken(h.JWTSecret, existing.ID, existing.AdminID, existing.Email, existing.Role)
				if tokErr != nil {
					writeError(w, http.StatusInternalServerError, "Failed to issue access token")
					return
				}
				issuedToken = tok
				activeUser = &existing
			} else {
				writeError(w, http.StatusConflict, "An account with this email already exists. Please sign in to send enquiries automatically.")
				return
			}
		} else if errors.Is(err, pgx.ErrNoRows) {
			rawPassword := req.Password
			if rawPassword != "" && len(rawPassword) < 6 {
				writeError(w, http.StatusBadRequest, "Password must be at least 6 characters")
				return
			}
			if rawPassword == "" {
				rawPassword = generateRandomPassword()
			}
			hash, hashErr := bcrypt.GenerateFromPassword([]byte(rawPassword), bcrypt.DefaultCost)
			if hashErr != nil {
				writeError(w, http.StatusInternalServerError, "Failed to secure account password")
				return
			}

			var created models.User
			userIDStr := generateCustomerID()
			err = tx.QueryRow(r.Context(), `
				INSERT INTO users (admin_id, email, name, phone, company_name, city, password_hash, role)
				VALUES ($1, $2, $3, $4, $5, $6, $7, 'customer')
				RETURNING id, admin_id, email, name, phone, company_name, city, role, created_at, updated_at
			`, userIDStr, req.Email, req.CustomerName, req.Phone, req.CompanyName, req.City, string(hash)).Scan(
				&created.ID, &created.AdminID, &created.Email, &created.Name,
				&created.Phone, &created.CompanyName, &created.City, &created.Role,
				&created.CreatedAt, &created.UpdatedAt,
			)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "Failed to create customer account")
				return
			}

			tok, tokErr := auth.GenerateToken(h.JWTSecret, created.ID, created.AdminID, created.Email, created.Role)
			if tokErr != nil {
				writeError(w, http.StatusInternalServerError, "Failed to issue access token")
				return
			}
			issuedToken = tok
			accountCreated = true
			activeUser = &created
		} else {
			writeError(w, http.StatusInternalServerError, "Failed to verify customer account")
			return
		}
	}

	var userIDPtr *int
	if activeUser != nil {
		uid := activeUser.ID
		userIDPtr = &uid
	}

	code := fmt.Sprintf("ENQ-%s-%04d", time.Now().Format("20060102"), rand.Intn(9000)+1000)

	var enq models.Enquiry
	err = tx.QueryRow(r.Context(), `
		INSERT INTO enquiries (user_id, enquiry_code, enquiry_type, customer_name, company_name, phone, email, city, message)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id, user_id, enquiry_code, enquiry_type, customer_name, company_name, phone, email, city, message, status, admin_notes, created_at, updated_at
	`, userIDPtr, code, req.EnquiryType, req.CustomerName, req.CompanyName, req.Phone, req.Email, req.City, req.Message).Scan(
		&enq.ID, &enq.UserID, &enq.EnquiryCode, &enq.EnquiryType, &enq.CustomerName, &enq.CompanyName,
		&enq.Phone, &enq.Email, &enq.City, &enq.Message, &enq.Status, &enq.AdminNotes,
		&enq.CreatedAt, &enq.UpdatedAt,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to save enquiry")
		return
	}

	enq.Items = make([]models.EnquiryItem, 0, len(req.Items))
	for _, it := range req.Items {
		var saved models.EnquiryItem
		err = tx.QueryRow(r.Context(), `
			INSERT INTO enquiry_items (enquiry_id, product_id, product_name, product_sku, selected_condition, quantity, quoted_unit_price)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
			RETURNING id, enquiry_id, product_id, product_name, product_sku, selected_condition, quantity, quoted_unit_price
		`, enq.ID, it.ProductID, it.ProductName, it.ProductSKU, it.SelectedCondition, it.Quantity, it.QuotedUnitPrice).Scan(
			&saved.ID, &saved.EnquiryID, &saved.ProductID, &saved.ProductName, &saved.ProductSKU,
			&saved.SelectedCondition, &saved.Quantity, &saved.QuotedUnitPrice,
		)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to save enquiry item")
			return
		}
		enq.Items = append(enq.Items, saved)
	}

	if req.EnquiryType == "cart" && userIDPtr != nil {
		if _, err := tx.Exec(r.Context(), `DELETE FROM cart_items WHERE user_id = $1`, *userIDPtr); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to clear submitted cart items")
			return
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to commit enquiry")
		return
	}

	notifyCtx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	waResult := whatsapp.NotifyEnquiry(notifyCtx, h.Pool, h.Config, enq)
	cancel()

	waErrSummary := waResult.SummaryError()
	if waErrSummary != "" {
		log.Printf("whatsapp notification for %s (provider=%s): %s", enq.EnquiryCode, waResult.Provider, waErrSummary)
	}

	enq.WhatsAppProvider = waResult.Provider
	enq.WhatsAppCustomerSent = waResult.Customer.Sent
	enq.WhatsAppAdminSent = waResult.Admin.Sent
	enq.WhatsAppError = waErrSummary

	_, _ = h.Pool.Exec(r.Context(), `
		UPDATE enquiries
		SET whatsapp_provider = $1,
		    whatsapp_customer_sent = $2,
		    whatsapp_admin_sent = $3,
		    whatsapp_error = $4,
		    updated_at = NOW()
		WHERE id = $5
	`, enq.WhatsAppProvider, enq.WhatsAppCustomerSent, enq.WhatsAppAdminSent, enq.WhatsAppError, enq.ID)

	resp := map[string]any{
		"enquiry":         enq,
		"account_created": accountCreated,
		"whatsapp":        waResult,
	}
	if activeUser != nil {
		resp["user"] = activeUser
	}
	if issuedToken != "" {
		resp["token"] = issuedToken
	}

	writeJSON(w, http.StatusCreated, resp)
}

func (h *EnquiryHandler) List(w http.ResponseWriter, r *http.Request) {
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))
	typeFilter := strings.TrimSpace(r.URL.Query().Get("type"))

	var clauses []string
	var args []any
	idx := 1
	if statusFilter != "" {
		clauses = append(clauses, fmt.Sprintf("status = $%d", idx))
		args = append(args, statusFilter)
		idx++
	}
	if typeFilter != "" {
		clauses = append(clauses, fmt.Sprintf("enquiry_type = $%d", idx))
		args = append(args, typeFilter)
		idx++
	}

	whereSQL := ""
	if len(clauses) > 0 {
		whereSQL = "WHERE " + strings.Join(clauses, " AND ")
	}

	rows, err := h.Pool.Query(r.Context(), fmt.Sprintf(`
		SELECT id, user_id, enquiry_code, enquiry_type, customer_name, company_name, phone, email, city, message, status, admin_notes, whatsapp_provider, whatsapp_customer_sent, whatsapp_admin_sent, whatsapp_error, created_at, updated_at
		FROM enquiries
		%s
		ORDER BY created_at DESC
	`, whereSQL), args...)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to list enquiries")
		return
	}
	defer rows.Close()

	enquiries := make([]models.Enquiry, 0)
	enqMap := make(map[int]int)
	for rows.Next() {
		var e models.Enquiry
		if err := rows.Scan(
			&e.ID, &e.UserID, &e.EnquiryCode, &e.EnquiryType, &e.CustomerName, &e.CompanyName,
			&e.Phone, &e.Email, &e.City, &e.Message, &e.Status, &e.AdminNotes,
			&e.WhatsAppProvider, &e.WhatsAppCustomerSent, &e.WhatsAppAdminSent, &e.WhatsAppError,
			&e.CreatedAt, &e.UpdatedAt,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan enquiry")
			return
		}
		e.Items = []models.EnquiryItem{}
		enqMap[e.ID] = len(enquiries)
		enquiries = append(enquiries, e)
	}

	if len(enquiries) > 0 {
		itemRows, err := h.Pool.Query(r.Context(), `
			SELECT id, enquiry_id, product_id, product_name, product_sku, selected_condition, quantity, quoted_unit_price
			FROM enquiry_items
			ORDER BY id ASC
		`)
		if err == nil {
			defer itemRows.Close()
			for itemRows.Next() {
				var it models.EnquiryItem
				if err := itemRows.Scan(
					&it.ID, &it.EnquiryID, &it.ProductID, &it.ProductName, &it.ProductSKU,
					&it.SelectedCondition, &it.Quantity, &it.QuotedUnitPrice,
				); err == nil {
					if pos, ok := enqMap[it.EnquiryID]; ok {
						enquiries[pos].Items = append(enquiries[pos].Items, it)
					}
				}
			}
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{"enquiries": enquiries})
}

type updateEnquiryStatusInput struct {
	Status     string `json:"status"`
	AdminNotes string `json:"admin_notes"`
}

func (h *EnquiryHandler) UpdateStatus(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Invalid enquiry ID")
		return
	}
	var req updateEnquiryStatusInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	if req.Status != "new" && req.Status != "contacted" && req.Status != "quoted" && req.Status != "closed" {
		writeError(w, http.StatusBadRequest, "Status must be one of: new, contacted, quoted, closed")
		return
	}

	tag, err := h.Pool.Exec(r.Context(), `
		UPDATE enquiries SET status = $1, admin_notes = $2, updated_at = NOW() WHERE id = $3
	`, req.Status, req.AdminNotes, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to update enquiry status")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Enquiry not found")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Enquiry updated"})
}
