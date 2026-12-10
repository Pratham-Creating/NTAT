package storage

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"
)

const (
	r2Region  = "auto"
	r2Service = "s3"
)

// R2Config holds Cloudflare R2 S3-compatible or Worker Gateway object storage credentials.
type R2Config struct {
	AccountID       string
	AccessKeyID     string
	SecretAccessKey string
	BucketName      string
	PublicURL       string
	Endpoint        string
	KeyPrefix       string
	GatewayURL      string
	GatewayToken    string
}

// R2Client uploads and checks objects in Cloudflare R2 using AWS Signature V4
// or an authenticated Cloudflare R2 Worker Gateway.
type R2Client struct {
	endpoint        string
	bucketName      string
	accessKeyID     string
	secretAccessKey string
	publicURL       string
	keyPrefix       string
	gatewayURL      string
	gatewayToken    string
	httpClient      *http.Client
	now             func() time.Time
}

// NewR2Client validates R2Config and returns a ready client, or nil if R2 is not configured.
// If only a subset of required R2 fields are provided, it returns a configuration error.
func NewR2Client(cfg R2Config) (*R2Client, error) {
	accountID := strings.TrimSpace(cfg.AccountID)
	accessKey := strings.TrimSpace(cfg.AccessKeyID)
	secretKey := strings.TrimSpace(cfg.SecretAccessKey)
	bucket := strings.TrimSpace(cfg.BucketName)
	publicURL := strings.TrimRight(strings.TrimSpace(cfg.PublicURL), "/")
	endpoint := strings.TrimRight(strings.TrimSpace(cfg.Endpoint), "/")
	keyPrefix := strings.Trim(strings.TrimSpace(cfg.KeyPrefix), "/")
	gatewayURL := strings.TrimRight(strings.TrimSpace(cfg.GatewayURL), "/")
	gatewayToken := strings.TrimSpace(cfg.GatewayToken)

	if gatewayURL != "" || gatewayToken != "" {
		var missing []string
		if gatewayURL == "" {
			missing = append(missing, "R2_GATEWAY_URL")
		}
		if gatewayToken == "" {
			missing = append(missing, "R2_GATEWAY_TOKEN")
		}
		if publicURL == "" {
			missing = append(missing, "R2_PUBLIC_URL")
		}
		if len(missing) > 0 {
			return nil, fmt.Errorf("incomplete Cloudflare R2 gateway configuration; missing: %s", strings.Join(missing, ", "))
		}
		if _, err := url.ParseRequestURI(gatewayURL); err != nil {
			return nil, fmt.Errorf("invalid R2 gateway URL: %w", err)
		}
		if _, err := url.ParseRequestURI(publicURL); err != nil {
			return nil, fmt.Errorf("invalid R2 public URL: %w", err)
		}
		return &R2Client{
			publicURL:    publicURL,
			keyPrefix:    keyPrefix,
			gatewayURL:   gatewayURL,
			gatewayToken: gatewayToken,
			httpClient:   &http.Client{Timeout: 30 * time.Second},
			now:          time.Now,
		}, nil
	}

	anySet := accountID != "" || accessKey != "" || secretKey != "" || bucket != "" || publicURL != "" || endpoint != ""
	if !anySet {
		return nil, nil
	}

	var missing []string
	if endpoint == "" && accountID == "" {
		missing = append(missing, "R2_ACCOUNT_ID (or R2_ENDPOINT)")
	}
	if accessKey == "" {
		missing = append(missing, "R2_ACCESS_KEY_ID")
	}
	if secretKey == "" {
		missing = append(missing, "R2_SECRET_ACCESS_KEY")
	}
	if bucket == "" {
		missing = append(missing, "R2_BUCKET_NAME")
	}
	if publicURL == "" {
		missing = append(missing, "R2_PUBLIC_URL")
	}
	if len(missing) > 0 {
		return nil, fmt.Errorf("incomplete Cloudflare R2 configuration; missing: %s", strings.Join(missing, ", "))
	}

	if endpoint == "" {
		endpoint = fmt.Sprintf("https://%s.r2.cloudflarestorage.com", accountID)
	}
	if _, err := url.ParseRequestURI(endpoint); err != nil {
		return nil, fmt.Errorf("invalid R2 endpoint URL: %w", err)
	}
	if _, err := url.ParseRequestURI(publicURL); err != nil {
		return nil, fmt.Errorf("invalid R2 public URL: %w", err)
	}

	return &R2Client{
		endpoint:        endpoint,
		bucketName:      bucket,
		accessKeyID:     accessKey,
		secretAccessKey: secretKey,
		publicURL:       publicURL,
		keyPrefix:       keyPrefix,
		httpClient: &http.Client{
			Timeout: 30 * time.Second,
		},
		now: time.Now,
	}, nil
}

// BuildObjectKey prepends the configured KeyPrefix if present and normalizes slashes.
func (c *R2Client) BuildObjectKey(relativePath string) string {
	clean := strings.TrimLeft(strings.TrimSpace(relativePath), "/")
	if c.keyPrefix == "" {
		return clean
	}
	if strings.HasPrefix(clean, c.keyPrefix+"/") {
		return clean
	}
	return c.keyPrefix + "/" + clean
}

// PublicURLForKey returns the public CDN URL for an uploaded object key.
func (c *R2Client) PublicURLForKey(objectKey string) string {
	clean := strings.TrimLeft(objectKey, "/")
	return c.publicURL + "/" + clean
}

// PutObject uploads bytes to Cloudflare R2 under objectKey and returns its public URL.
func (c *R2Client) PutObject(ctx context.Context, objectKey string, data []byte, contentType string) (string, error) {
	if c == nil {
		return "", errors.New("r2 client is nil")
	}
	cleanKey := strings.TrimLeft(strings.TrimSpace(objectKey), "/")
	if cleanKey == "" {
		return "", errors.New("object key is required")
	}
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	headers := map[string]string{
		"Content-Type":  contentType,
		"Cache-Control": "public, max-age=31536000, immutable",
	}

	resp, err := c.doSignedRequest(ctx, http.MethodPut, cleanKey, data, headers)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return "", fmt.Errorf("r2 PutObject failed (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	return c.PublicURLForKey(cleanKey), nil
}

// HeadObject returns true if objectKey already exists in the R2 bucket.
func (c *R2Client) HeadObject(ctx context.Context, objectKey string) (bool, error) {
	if c == nil {
		return false, errors.New("r2 client is nil")
	}
	cleanKey := strings.TrimLeft(strings.TrimSpace(objectKey), "/")
	if cleanKey == "" {
		return false, errors.New("object key is required")
	}

	resp, err := c.doSignedRequest(ctx, http.MethodHead, cleanKey, nil, nil)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusOK {
		return true, nil
	}
	if resp.StatusCode == http.StatusNotFound {
		return false, nil
	}
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
	return false, fmt.Errorf("r2 HeadObject failed (%d): %s", resp.StatusCode, strings.TrimSpace(string(body)))
}

func (c *R2Client) doSignedRequest(ctx context.Context, method, objectKey string, payload []byte, extraHeaders map[string]string) (*http.Response, error) {
	if c.gatewayURL != "" {
		targetURL := fmt.Sprintf("%s/%s", c.gatewayURL, encodeS3Path(objectKey))
		var bodyReader io.Reader
		if payload != nil {
			bodyReader = bytes.NewReader(payload)
		}
		req, err := http.NewRequestWithContext(ctx, method, targetURL, bodyReader)
		if err != nil {
			return nil, err
		}
		if payload != nil {
			req.ContentLength = int64(len(payload))
		}
		req.Header.Set("Authorization", "Bearer "+c.gatewayToken)
		for k, v := range extraHeaders {
			if strings.TrimSpace(k) != "" {
				req.Header.Set(k, strings.TrimSpace(v))
			}
		}
		return c.httpClient.Do(req)
	}

	parsedEndpoint, err := url.Parse(c.endpoint)
	if err != nil {
		return nil, err
	}

	encodedKey := encodeS3Path(objectKey)
	basePath := strings.TrimRight(parsedEndpoint.Path, "/")
	canonicalURI := fmt.Sprintf("%s/%s/%s", basePath, encodeS3Segment(c.bucketName), encodedKey)
	targetURL := fmt.Sprintf("%s://%s%s", parsedEndpoint.Scheme, parsedEndpoint.Host, canonicalURI)

	var bodyReader io.Reader
	if payload != nil {
		bodyReader = bytes.NewReader(payload)
	}
	req, err := http.NewRequestWithContext(ctx, method, targetURL, bodyReader)
	if err != nil {
		return nil, err
	}
	if payload != nil {
		req.ContentLength = int64(len(payload))
	}

	now := c.now().UTC()
	amzDate := now.Format("20060102T150405Z")
	dateStamp := now.Format("20060102")
	payloadHash := sha256Hex(payload)

	headers := map[string]string{
		"host":                 parsedEndpoint.Host,
		"x-amz-content-sha256": payloadHash,
		"x-amz-date":           amzDate,
	}
	for k, v := range extraHeaders {
		lower := strings.ToLower(strings.TrimSpace(k))
		if lower != "" {
			headers[lower] = strings.TrimSpace(v)
			req.Header.Set(k, strings.TrimSpace(v))
		}
	}
	req.Header.Set("x-amz-content-sha256", payloadHash)
	req.Header.Set("x-amz-date", amzDate)

	headerNames := make([]string, 0, len(headers))
	for k := range headers {
		headerNames = append(headerNames, k)
	}
	sort.Strings(headerNames)

	var canonicalHeaders strings.Builder
	for _, k := range headerNames {
		canonicalHeaders.WriteString(k)
		canonicalHeaders.WriteByte(':')
		canonicalHeaders.WriteString(headers[k])
		canonicalHeaders.WriteByte('\n')
	}
	signedHeaders := strings.Join(headerNames, ";")

	canonicalRequest := strings.Join([]string{
		method,
		canonicalURI,
		"",
		canonicalHeaders.String(),
		signedHeaders,
		payloadHash,
	}, "\n")

	credentialScope := fmt.Sprintf("%s/%s/%s/aws4_request", dateStamp, r2Region, r2Service)
	stringToSign := strings.Join([]string{
		"AWS4-HMAC-SHA256",
		amzDate,
		credentialScope,
		sha256Hex([]byte(canonicalRequest)),
	}, "\n")

	signingKey := deriveSigningKey(c.secretAccessKey, dateStamp, r2Region, r2Service)
	signature := hex.EncodeToString(hmacSHA256(signingKey, stringToSign))

	authHeader := fmt.Sprintf(
		"AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s",
		c.accessKeyID,
		credentialScope,
		signedHeaders,
		signature,
	)
	req.Header.Set("Authorization", authHeader)

	return c.httpClient.Do(req)
}

func encodeS3Path(p string) string {
	parts := strings.Split(p, "/")
	for i, part := range parts {
		parts[i] = encodeS3Segment(part)
	}
	return strings.Join(parts, "/")
}

func encodeS3Segment(s string) string {
	escaped := url.PathEscape(s)
	// PathEscape leaves '+' unescaped; AWS SigV4 requires '+' -> '%20' / '%2B' consistency,
	// and url.PathEscape already escapes spaces as '%20' and leaves '+' literal, so escape '+'.
	return strings.ReplaceAll(escaped, "+", "%2B")
}

func sha256Hex(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func hmacSHA256(key []byte, data string) []byte {
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(data))
	return mac.Sum(nil)
}

func deriveSigningKey(secretKey, dateStamp, region, service string) []byte {
	kDate := hmacSHA256([]byte("AWS4"+secretKey), dateStamp)
	kRegion := hmacSHA256(kDate, region)
	kService := hmacSHA256(kRegion, service)
	return hmacSHA256(kService, "aws4_request")
}
