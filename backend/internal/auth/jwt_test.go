package auth

import (
	"testing"
	"time"
)

func TestGenerateAndParseToken(t *testing.T) {
	secret := "test-secret-key"
	token, err := GenerateToken(secret, 42, "KT-ADMIN", "admin@kaletaps.com", "admin")
	if err != nil {
		t.Fatalf("GenerateToken failed: %v", err)
	}

	claims, err := ParseToken(secret, token)
	if err != nil {
		t.Fatalf("ParseToken failed: %v", err)
	}

	if claims.UserID != 42 || claims.AdminID != "KT-ADMIN" || claims.Role != "admin" {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	if claims.ExpiresAt == nil || time.Until(claims.ExpiresAt.Time) < 90*24*time.Hour {
		t.Fatalf("expected long-lived JWT (>= 90 days), got %v", claims.ExpiresAt)
	}

	if _, err := ParseToken("wrong-secret", token); err == nil {
		t.Fatal("expected error when parsing with wrong secret")
	}
}
