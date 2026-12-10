package handlers

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/ntat/kale-taps-backend/internal/storage"
)

func createImageMultipartRequest(t *testing.T, filename string, payload []byte) *http.Request {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("image", filename)
	if err != nil {
		t.Fatalf("CreateFormFile: %v", err)
	}
	if _, err := part.Write(payload); err != nil {
		t.Fatalf("part.Write: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("writer.Close: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/admin/upload", &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	return req
}

func TestUploadImageToR2(t *testing.T) {
	r2Srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut {
			t.Fatalf("expected PUT to R2, got %s", r.Method)
		}
		if r.Header.Get("Content-Type") != "image/webp" {
			t.Fatalf("expected image/webp Content-Type, got %s", r.Header.Get("Content-Type"))
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer r2Srv.Close()

	r2Client, err := storage.NewR2Client(storage.R2Config{
		Endpoint:        r2Srv.URL,
		AccessKeyID:     "key",
		SecretAccessKey: "secret",
		BucketName:      "ntat-products",
		PublicURL:       "https://cdn.example.com",
		KeyPrefix:       "products",
	})
	if err != nil {
		t.Fatalf("NewR2Client: %v", err)
	}

	h := &UploadHandler{R2: r2Client}
	req := createImageMultipartRequest(t, "M10 Tap.webp", []byte("RIFFwebp"))
	rec := httptest.NewRecorder()
	h.UploadImage(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}
	if resp["storage"] != "r2" {
		t.Fatalf("expected storage=r2, got %q", resp["storage"])
	}
	if !strings.HasPrefix(resp["url"], "https://cdn.example.com/products/") || !strings.HasSuffix(resp["url"], "-m10-tap.webp") {
		t.Fatalf("unexpected R2 public url: %q", resp["url"])
	}
}

func TestUploadImageLocalFallback(t *testing.T) {
	dir := t.TempDir()
	h := &UploadHandler{UploadDir: dir}

	req := createImageMultipartRequest(t, "drill.png", []byte("pngdata"))
	rec := httptest.NewRecorder()
	h.UploadImage(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}
	if resp["storage"] != "local" {
		t.Fatalf("expected storage=local, got %q", resp["storage"])
	}
	if !strings.HasPrefix(resp["url"], "/uploads/") || !strings.HasSuffix(resp["url"], "-drill.png") {
		t.Fatalf("unexpected local url: %q", resp["url"])
	}
}
