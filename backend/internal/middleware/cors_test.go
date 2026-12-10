package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCORSMultiOriginAndWildcardSubdomain(t *testing.T) {
	mw := CORS("https://kaletaps.com, https://www.kaletaps.com/, https://*.pages.dev")
	handler := mw(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	cases := []struct {
		name       string
		method     string
		origin     string
		wantCode   int
		wantHeader string
	}{
		{"exact match", http.MethodGet, "https://kaletaps.com", http.StatusOK, "https://kaletaps.com"},
		{"trimmed slash config", http.MethodGet, "https://www.kaletaps.com", http.StatusOK, "https://www.kaletaps.com"},
		{"wildcard subdomain", http.MethodGet, "https://preview-123.ntat.pages.dev", http.StatusOK, "https://preview-123.ntat.pages.dev"},
		{"disallowed preflight", http.MethodOptions, "https://evil.example", http.StatusForbidden, ""},
		{"allowed preflight", http.MethodOptions, "https://ntat.pages.dev", http.StatusNoContent, "https://ntat.pages.dev"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(tc.method, "/api/products", nil)
			if tc.origin != "" {
				req.Header.Set("Origin", tc.origin)
			}
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			if rec.Code != tc.wantCode {
				t.Fatalf("expected status %d, got %d", tc.wantCode, rec.Code)
			}
			if got := rec.Header().Get("Access-Control-Allow-Origin"); got != tc.wantHeader {
				t.Fatalf("expected Access-Control-Allow-Origin=%q, got %q", tc.wantHeader, got)
			}
		})
	}
}

func TestCORSAllowAllDefault(t *testing.T) {
	mw := CORS("")
	handler := mw(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	req.Header.Set("Origin", "https://any.example")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
		t.Fatalf("expected '*', got %q", got)
	}
}
