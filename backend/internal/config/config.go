package config

import (
	"os"
	"strings"
)

type Config struct {
	Port                       string
	DatabaseURL                string
	DBSimpleProtocol           bool
	JWTSecret                  string
	AdminID                    string
	AdminEmail                 string
	AdminPassword              string
	UploadDir                  string
	AllowedOrigin              string
	R2AccountID                string
	R2AccessKeyID              string
	R2SecretAccessKey          string
	R2BucketName               string
	R2PublicURL                string
	R2Endpoint                 string
	R2KeyPrefix                string
	R2GatewayURL               string
	R2GatewayToken             string
	WhatsAppProvider           string
	AdminWhatsAppNumber        string
	WhatsAppDefaultCountryCode string
	WhatsAppMetaAccessToken    string
	WhatsAppMetaPhoneNumberID  string
	WhatsAppMetaAPIVersion     string
	WhatsAppTwilioAccountSID   string
	WhatsAppTwilioAuthToken    string
	WhatsAppTwilioFromNumber   string
}

func Load() Config {
	return Config{
		Port:                       getEnv("PORT", "8080"),
		DatabaseURL:                getEnv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/ntat_db?sslmode=disable"),
		DBSimpleProtocol:           getBoolEnv("DB_SIMPLE_PROTOCOL", false),
		JWTSecret:                  getEnv("JWT_SECRET", "ntat-kale-taps-dev-jwt-secret-change-in-production"),
		AdminID:                    getEnv("ADMIN_ID", "KT-ADMIN"),
		AdminEmail:                 getEnv("ADMIN_EMAIL", "admin@kaletaps.com"),
		AdminPassword:              getEnv("ADMIN_PASSWORD", "KaleTaps@2026"),
		UploadDir:                  getEnv("UPLOAD_DIR", "./uploads"),
		AllowedOrigin:              getEnv("ALLOWED_ORIGIN", "*"),
		R2AccountID:                getEnv("R2_ACCOUNT_ID", ""),
		R2AccessKeyID:              getEnv("R2_ACCESS_KEY_ID", ""),
		R2SecretAccessKey:          getEnv("R2_SECRET_ACCESS_KEY", ""),
		R2BucketName:               getEnv("R2_BUCKET_NAME", ""),
		R2PublicURL:                getEnv("R2_PUBLIC_URL", ""),
		R2Endpoint:                 getEnv("R2_ENDPOINT", ""),
		R2KeyPrefix:                getEnv("R2_KEY_PREFIX", "products"),
		R2GatewayURL:               getEnv("R2_GATEWAY_URL", ""),
		R2GatewayToken:             getEnv("R2_GATEWAY_TOKEN", ""),
		WhatsAppProvider:           getEnv("WHATSAPP_PROVIDER", ""),
		AdminWhatsAppNumber:        getEnv("ADMIN_WHATSAPP_NUMBER", ""),
		WhatsAppDefaultCountryCode: getEnv("WHATSAPP_DEFAULT_COUNTRY_CODE", "91"),
		WhatsAppMetaAccessToken:    getEnv("WHATSAPP_META_ACCESS_TOKEN", ""),
		WhatsAppMetaPhoneNumberID:  getEnv("WHATSAPP_META_PHONE_NUMBER_ID", ""),
		WhatsAppMetaAPIVersion:     getEnv("WHATSAPP_META_API_VERSION", "v21.0"),
		WhatsAppTwilioAccountSID:   getEnv("WHATSAPP_TWILIO_ACCOUNT_SID", ""),
		WhatsAppTwilioAuthToken:    getEnv("WHATSAPP_TWILIO_AUTH_TOKEN", ""),
		WhatsAppTwilioFromNumber:   getEnv("WHATSAPP_TWILIO_FROM_NUMBER", ""),
	}
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func getBoolEnv(key string, fallback bool) bool {
	v := strings.ToLower(strings.TrimSpace(os.Getenv(key)))
	switch v {
	case "1", "true", "yes", "on":
		return true
	case "0", "false", "no", "off":
		return false
	default:
		return fallback
	}
}
