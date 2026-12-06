package config

import (
	"os"
)

type Config struct {
	Port                       string
	DatabaseURL                string
	JWTSecret                  string
	AdminID                    string
	AdminEmail                 string
	AdminPassword              string
	UploadDir                  string
	AllowedOrigin              string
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
		JWTSecret:                  getEnv("JWT_SECRET", "ntat-kale-taps-dev-jwt-secret-change-in-production"),
		AdminID:                    getEnv("ADMIN_ID", "KT-ADMIN"),
		AdminEmail:                 getEnv("ADMIN_EMAIL", "admin@kaletaps.com"),
		AdminPassword:              getEnv("ADMIN_PASSWORD", "KaleTaps@2026"),
		UploadDir:                  getEnv("UPLOAD_DIR", "./uploads"),
		AllowedOrigin:              getEnv("ALLOWED_ORIGIN", "*"),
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
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
