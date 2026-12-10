package middleware

import (
	"net/http"
	"strings"
)

// CORS configures cross-origin headers. allowedOrigin supports "*", a single origin,
// or comma-separated origins (including wildcard subdomains like "https://*.pages.dev").
func CORS(allowedOrigin string) func(http.Handler) http.Handler {
	patterns, allowAll := parseAllowedOrigins(allowedOrigin)

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			reqOrigin := strings.TrimRight(strings.TrimSpace(r.Header.Get("Origin")), "/")

			if allowAll {
				w.Header().Set("Access-Control-Allow-Origin", "*")
			} else if reqOrigin != "" && isOriginAllowed(reqOrigin, patterns) {
				w.Header().Set("Access-Control-Allow-Origin", reqOrigin)
				w.Header().Add("Vary", "Origin")
			}

			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Max-Age", "86400")

			if r.Method == http.MethodOptions {
				if !allowAll && reqOrigin != "" && !isOriginAllowed(reqOrigin, patterns) {
					w.WriteHeader(http.StatusForbidden)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

func parseAllowedOrigins(raw string) ([]string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || trimmed == "*" {
		return nil, true
	}

	parts := strings.Split(trimmed, ",")
	patterns := make([]string, 0, len(parts))
	for _, p := range parts {
		clean := strings.TrimRight(strings.TrimSpace(p), "/")
		if clean == "" {
			continue
		}
		if clean == "*" {
			return nil, true
		}
		patterns = append(patterns, clean)
	}
	if len(patterns) == 0 {
		return nil, true
	}
	return patterns, false
}

func isOriginAllowed(origin string, patterns []string) bool {
	for _, p := range patterns {
		if strings.EqualFold(origin, p) {
			return true
		}
		// Support wildcard subdomain pattern such as "https://*.pages.dev".
		if idx := strings.Index(p, "://*."); idx != -1 {
			schemePrefix := p[:idx+3] // e.g. "https://"
			domainSuffix := p[idx+4:] // e.g. ".pages.dev"
			if strings.HasPrefix(strings.ToLower(origin), strings.ToLower(schemePrefix)) &&
				strings.HasSuffix(strings.ToLower(origin), strings.ToLower(domainSuffix)) &&
				len(origin) > len(schemePrefix)+len(domainSuffix) {
				return true
			}
		}
	}
	return false
}
