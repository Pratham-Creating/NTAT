package handlers

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/ntat/kale-taps-backend/internal/storage"
)

const maxUploadBytes = 8 << 20 // 8 MB

type UploadHandler struct {
	UploadDir string
	R2        *storage.R2Client
}

var allowedImageContentTypes = map[string]string{
	".jpg":  "image/jpeg",
	".jpeg": "image/jpeg",
	".png":  "image/png",
	".webp": "image/webp",
	".svg":  "image/svg+xml",
}

func (h *UploadHandler) UploadImage(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes)
	if err := r.ParseMultipartForm(maxUploadBytes); err != nil {
		writeError(w, http.StatusBadRequest, "Image upload exceeds 8MB or invalid multipart form")
		return
	}

	file, header, err := r.FormFile("image")
	if err != nil {
		writeError(w, http.StatusBadRequest, "Missing 'image' file field")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	contentType, ok := allowedImageContentTypes[ext]
	if !ok {
		writeError(w, http.StatusBadRequest, "Unsupported file format. Allowed: jpg, jpeg, png, webp, svg")
		return
	}

	data, err := io.ReadAll(io.LimitReader(file, maxUploadBytes+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "Failed to read uploaded image")
		return
	}
	if len(data) == 0 {
		writeError(w, http.StatusBadRequest, "Uploaded image file is empty")
		return
	}
	if len(data) > maxUploadBytes {
		writeError(w, http.StatusBadRequest, "Image upload exceeds 8MB limit")
		return
	}

	base := slugify(strings.TrimSuffix(header.Filename, ext))
	filename := fmt.Sprintf("%d-%s%s", time.Now().UnixNano(), base, ext)

	if h.R2 != nil {
		key := h.R2.BuildObjectKey(filename)
		publicURL, err := h.R2.PutObject(r.Context(), key, data, contentType)
		if err != nil {
			writeError(w, http.StatusBadGateway, "Failed to store image in Cloudflare R2: "+err.Error())
			return
		}
		writeJSON(w, http.StatusCreated, map[string]string{
			"url":     publicURL,
			"key":     key,
			"storage": "r2",
		})
		return
	}

	if err := os.MkdirAll(h.UploadDir, 0755); err != nil {
		writeError(w, http.StatusInternalServerError, "Unable to prepare upload directory")
		return
	}

	dstPath := filepath.Join(h.UploadDir, filename)
	if err := os.WriteFile(dstPath, data, 0644); err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to save uploaded image")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{
		"url":     "/uploads/" + filename,
		"storage": "local",
	})
}
