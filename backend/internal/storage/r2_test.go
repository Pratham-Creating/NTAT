package storage

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestNewR2ClientUnconfigured(t *testing.T) {
	client, err := NewR2Client(R2Config{})
	if err != nil {
		t.Fatalf("expected nil error when unconfigured, got %v", err)
	}
	if client != nil {
		t.Fatalf("expected nil client when unconfigured")
	}
}

func TestNewR2ClientPartialErrors(t *testing.T) {
	_, err := NewR2Client(R2Config{
		AccountID:  "acct-123",
		BucketName: "my-bucket",
	})
	if err == nil {
		t.Fatal("expected error when R2 config is incomplete")
	}
}

func TestR2PutObjectAndHeadObject(t *testing.T) {
	var gotMethod string
	var gotPath string
	var gotAuth string
	var gotContentType string
	var gotCacheControl string
	var gotBody string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotMethod = r.Method
		gotPath = r.URL.Path
		gotAuth = r.Header.Get("Authorization")
		gotContentType = r.Header.Get("Content-Type")
		gotCacheControl = r.Header.Get("Cache-Control")
		b, _ := io.ReadAll(r.Body)
		gotBody = string(b)

		if r.Method == http.MethodHead {
			if strings.HasSuffix(r.URL.Path, "missing.png") {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.WriteHeader(http.StatusOK)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	client, err := NewR2Client(R2Config{
		Endpoint:        srv.URL,
		AccessKeyID:     "test-access-key",
		SecretAccessKey: "test-secret-key",
		BucketName:      "ntat-media",
		PublicURL:       "https://cdn.kaletaps.com/",
		KeyPrefix:       "products",
	})
	if err != nil {
		t.Fatalf("unexpected error creating client: %v", err)
	}
	client.now = func() time.Time {
		return time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	}

	key := client.BuildObjectKey("tap-01.png")
	if key != "products/tap-01.png" {
		t.Fatalf("unexpected object key: %s", key)
	}

	pubURL, err := client.PutObject(context.Background(), key, []byte("png-bytes"), "image/png")
	if err != nil {
		t.Fatalf("PutObject failed: %v", err)
	}

	if pubURL != "https://cdn.kaletaps.com/products/tap-01.png" {
		t.Fatalf("unexpected public URL: %s", pubURL)
	}
	if gotMethod != http.MethodPut {
		t.Fatalf("expected PUT, got %s", gotMethod)
	}
	if gotPath != "/ntat-media/products/tap-01.png" {
		t.Fatalf("expected /ntat-media/products/tap-01.png, got %s", gotPath)
	}
	if !strings.HasPrefix(gotAuth, "AWS4-HMAC-SHA256 Credential=test-access-key/20261206/auto/s3/aws4_request, SignedHeaders=") {
		t.Fatalf("unexpected Authorization header: %s", gotAuth)
	}
	if gotContentType != "image/png" {
		t.Fatalf("expected image/png, got %s", gotContentType)
	}
	if gotCacheControl != "public, max-age=31536000, immutable" {
		t.Fatalf("unexpected Cache-Control: %s", gotCacheControl)
	}
	if gotBody != "png-bytes" {
		t.Fatalf("unexpected body: %q", gotBody)
	}

	exists, err := client.HeadObject(context.Background(), key)
	if err != nil || !exists {
		t.Fatalf("expected HeadObject true, got exists=%v err=%v", exists, err)
	}
	missing, err := client.HeadObject(context.Background(), "products/missing.png")
	if err != nil || missing {
		t.Fatalf("expected HeadObject false, got exists=%v err=%v", missing, err)
	}
}

func TestR2GatewayPutAndHead(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer secret-gw-token" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		if r.Method == http.MethodHead {
			w.WriteHeader(http.StatusOK)
			return
		}
		if r.Method != http.MethodPut || r.URL.Path != "/products/tap.png" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		w.WriteHeader(http.StatusCreated)
	}))
	defer srv.Close()

	client, err := NewR2Client(R2Config{
		GatewayURL:   srv.URL,
		GatewayToken: "secret-gw-token",
		PublicURL:    "https://cdn.kaletaps.com",
		KeyPrefix:    "products",
	})
	if err != nil {
		t.Fatalf("NewR2Client gateway: %v", err)
	}

	url, err := client.PutObject(context.Background(), client.BuildObjectKey("tap.png"), []byte("img"), "image/png")
	if err != nil {
		t.Fatalf("PutObject gateway: %v", err)
	}
	if url != "https://cdn.kaletaps.com/products/tap.png" {
		t.Fatalf("unexpected url: %s", url)
	}
	ok, err := client.HeadObject(context.Background(), "products/tap.png")
	if err != nil || !ok {
		t.Fatalf("HeadObject gateway: ok=%v err=%v", ok, err)
	}
}
