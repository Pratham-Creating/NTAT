package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/ntat/kale-taps-backend/internal/auth"
)

func TestRequireAdmin(t *testing.T) {
	secret := "test-secret"
	protected := RequireAdmin(secret)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	// Missing token -> 401
	req := httptest.NewRequest(http.MethodGet, "/api/admin/enquiries", nil)
	rec := httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for missing token, got %d", rec.Code)
	}

	// Non-admin role -> 403
	userTok, err := auth.GenerateToken(secret, 2, "USER-01", "user@example.com", "customer")
	if err != nil {
		t.Fatal(err)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/admin/enquiries", nil)
	req.Header.Set("Authorization", "Bearer "+userTok)
	rec = httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for non-admin role, got %d", rec.Code)
	}

	// Valid admin role -> 200
	adminTok, err := auth.GenerateToken(secret, 1, "KT-ADMIN", "admin@kaletaps.com", "admin")
	if err != nil {
		t.Fatal(err)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/admin/enquiries", nil)
	req.Header.Set("Authorization", "Bearer "+adminTok)
	rec = httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid admin token, got %d", rec.Code)
	}

	// RequireAuth allows customer role
	authOnly := RequireAuth(secret)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	req = httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	req.Header.Set("Authorization", "Bearer "+userTok)
	rec = httptest.NewRecorder()
	authOnly.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid customer token on RequireAuth, got %d", rec.Code)
	}

	// OptionalAuth passes through without token and injects claims when valid token present
	optAuth := OptionalAuth(secret)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if c, ok := GetClaims(r); ok && c.UserID == 2 {
			w.WriteHeader(http.StatusAccepted)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	req = httptest.NewRequest(http.MethodPost, "/api/enquiries", nil)
	rec = httptest.NewRecorder()
	optAuth.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for unauthenticated OptionalAuth, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/enquiries", nil)
	req.Header.Set("Authorization", "Bearer "+userTok)
	rec = httptest.NewRecorder()
	optAuth.ServeHTTP(rec, req)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202 with claims on OptionalAuth, got %d", rec.Code)
	}
}
