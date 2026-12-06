package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/whatsapp"
)

type SettingsHandler struct {
	Pool   *pgxpool.Pool
	Config config.Config
}

func (h *SettingsHandler) GetAll(w http.ResponseWriter, r *http.Request) {
	rows, err := h.Pool.Query(r.Context(), `SELECT key, value FROM site_settings WHERE key <> 'whatsapp_config'`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to load site settings")
		return
	}
	defer rows.Close()

	settings := make(map[string]json.RawMessage)
	for rows.Next() {
		var k string
		var v json.RawMessage
		if err := rows.Scan(&k, &v); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan setting")
			return
		}
		settings[k] = v
	}

	writeJSON(w, http.StatusOK, map[string]any{"settings": settings})
}

func (h *SettingsHandler) Update(w http.ResponseWriter, r *http.Request) {
	key := strings.TrimSpace(r.PathValue("key"))
	if key == "" {
		writeError(w, http.StatusBadRequest, "Setting key is required")
		return
	}
	if key == "whatsapp_config" {
		writeError(w, http.StatusBadRequest, "Use /api/admin/whatsapp-settings to update WhatsApp configuration")
		return
	}

	var payload struct {
		Value json.RawMessage `json:"value"`
	}
	if err := decodeJSON(r, &payload); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}
	if len(payload.Value) == 0 || !json.Valid(payload.Value) {
		writeError(w, http.StatusBadRequest, "Valid JSON value is required")
		return
	}

	_, err := h.Pool.Exec(r.Context(), `
		INSERT INTO site_settings (key, value, updated_at)
		VALUES ($1, $2, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
	`, key, payload.Value)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to save setting")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"key": key, "value": payload.Value})
}

type whatsappSettingsView struct {
	Provider             string `json:"provider"`
	ActiveProvider       string `json:"active_provider"`
	Configured           bool   `json:"configured"`
	DefaultCountryCode   string `json:"default_country_code"`
	AdminWhatsApp        string `json:"admin_whatsapp"`
	MetaPhoneNumberID    string `json:"meta_phone_number_id"`
	MetaAPIVersion       string `json:"meta_api_version"`
	HasMetaAccessToken   bool   `json:"has_meta_access_token"`
	MetaAccessTokenMask  string `json:"meta_access_token_masked"`
	TwilioAccountSID     string `json:"twilio_account_sid"`
	TwilioFromNumber     string `json:"twilio_from_number"`
	HasTwilioAuthToken   bool   `json:"has_twilio_auth_token"`
	TwilioAuthTokenMask  string `json:"twilio_auth_token_masked"`
	EnvFallbackMeta      bool   `json:"env_fallback_meta"`
	EnvFallbackTwilio    bool   `json:"env_fallback_twilio"`
}

func (h *SettingsHandler) buildWhatsAppView(ctx context.Context) whatsappSettingsView {
	eff := whatsapp.ResolveEffectiveConfig(ctx, h.Pool, h.Config)
	return whatsappSettingsView{
		Provider:            eff.Provider,
		ActiveProvider:      eff.ActiveProvider,
		Configured:          eff.Configured,
		DefaultCountryCode:  eff.DefaultCountryCode,
		AdminWhatsApp:       eff.AdminWhatsApp,
		MetaPhoneNumberID:   eff.MetaPhoneNumberID,
		MetaAPIVersion:      eff.MetaAPIVersion,
		HasMetaAccessToken:  eff.MetaAccessToken != "",
		MetaAccessTokenMask: maskSecret(eff.MetaAccessToken),
		TwilioAccountSID:    eff.TwilioAccountSID,
		TwilioFromNumber:    eff.TwilioFromNumber,
		HasTwilioAuthToken:  eff.TwilioAuthToken != "",
		TwilioAuthTokenMask: maskSecret(eff.TwilioAuthToken),
		EnvFallbackMeta:     h.Config.WhatsAppMetaAccessToken != "" && h.Config.WhatsAppMetaPhoneNumberID != "",
		EnvFallbackTwilio:   h.Config.WhatsAppTwilioAccountSID != "" && h.Config.WhatsAppTwilioAuthToken != "" && h.Config.WhatsAppTwilioFromNumber != "",
	}
}

func (h *SettingsHandler) GetWhatsAppSettings(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"whatsapp": h.buildWhatsAppView(r.Context()),
	})
}

type updateWhatsAppSettingsInput struct {
	Provider             string `json:"provider"`
	DefaultCountryCode   string `json:"default_country_code"`
	AdminWhatsApp        string `json:"admin_whatsapp"`
	MetaAccessToken      string `json:"meta_access_token"`
	ClearMetaAccessToken bool   `json:"clear_meta_access_token"`
	MetaPhoneNumberID    string `json:"meta_phone_number_id"`
	MetaAPIVersion       string `json:"meta_api_version"`
	TwilioAccountSID     string `json:"twilio_account_sid"`
	TwilioAuthToken      string `json:"twilio_auth_token"`
	ClearTwilioAuthToken bool   `json:"clear_twilio_auth_token"`
	TwilioFromNumber     string `json:"twilio_from_number"`
}

func (h *SettingsHandler) UpdateWhatsAppSettings(w http.ResponseWriter, r *http.Request) {
	var req updateWhatsAppSettingsInput
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	provider := strings.ToLower(strings.TrimSpace(req.Provider))
	if provider != "" && provider != whatsapp.ProviderMeta && provider != whatsapp.ProviderTwilio && provider != whatsapp.ProviderDisabled {
		writeError(w, http.StatusBadRequest, "Provider must be auto (''), meta, twilio, or disabled")
		return
	}

	var existing whatsapp.StoredConfig
	var rawExisting []byte
	err := h.Pool.QueryRow(r.Context(), `SELECT value FROM site_settings WHERE key = 'whatsapp_config'`).Scan(&rawExisting)
	if err == nil && len(rawExisting) > 0 {
		_ = json.Unmarshal(rawExisting, &existing)
	} else if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusInternalServerError, "Failed to read existing WhatsApp config")
		return
	}

	next := whatsapp.StoredConfig{
		Provider:           provider,
		DefaultCountryCode: strings.TrimSpace(req.DefaultCountryCode),
		MetaAccessToken:    existing.MetaAccessToken,
		MetaPhoneNumberID:  strings.TrimSpace(req.MetaPhoneNumberID),
		MetaAPIVersion:     strings.TrimSpace(req.MetaAPIVersion),
		TwilioAccountSID:   strings.TrimSpace(req.TwilioAccountSID),
		TwilioAuthToken:    existing.TwilioAuthToken,
		TwilioFromNumber:   strings.TrimSpace(req.TwilioFromNumber),
	}

	if req.ClearMetaAccessToken {
		next.MetaAccessToken = ""
	} else if tok := strings.TrimSpace(req.MetaAccessToken); tok != "" {
		next.MetaAccessToken = tok
	}

	if req.ClearTwilioAuthToken {
		next.TwilioAuthToken = ""
	} else if tok := strings.TrimSpace(req.TwilioAuthToken); tok != "" {
		next.TwilioAuthToken = tok
	}

	rawNext, err := json.Marshal(next)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to encode WhatsApp config")
		return
	}

	if _, err := h.Pool.Exec(r.Context(), `
		INSERT INTO site_settings (key, value, updated_at)
		VALUES ('whatsapp_config', $1, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
	`, rawNext); err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to save WhatsApp config")
		return
	}

	if adminWA := strings.TrimSpace(req.AdminWhatsApp); adminWA != "" {
		contact := map[string]any{}
		var rawContact []byte
		if cErr := h.Pool.QueryRow(r.Context(), `SELECT value FROM site_settings WHERE key = 'contact_info'`).Scan(&rawContact); cErr == nil && len(rawContact) > 0 {
			_ = json.Unmarshal(rawContact, &contact)
		}
		contact["whatsapp"] = adminWA
		if rawContactOut, mErr := json.Marshal(contact); mErr == nil {
			_, _ = h.Pool.Exec(r.Context(), `
				INSERT INTO site_settings (key, value, updated_at)
				VALUES ('contact_info', $1, NOW())
				ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
			`, rawContactOut)
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"whatsapp": h.buildWhatsAppView(r.Context()),
	})
}

func (h *SettingsHandler) TestWhatsApp(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Recipient string `json:"recipient"`
		Message   string `json:"message"`
	}
	if err := decodeJSON(r, &req); err != nil && err.Error() != "EOF" {
		writeError(w, http.StatusBadRequest, "Invalid JSON payload")
		return
	}

	eff := whatsapp.ResolveEffectiveConfig(r.Context(), h.Pool, h.Config)
	recipient := strings.TrimSpace(req.Recipient)
	if recipient == "" {
		recipient = eff.AdminWhatsApp
	}
	if recipient == "" {
		writeError(w, http.StatusBadRequest, "No test recipient or Admin WhatsApp number configured")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()

	status := whatsapp.SendTestMessage(ctx, eff, nil, recipient, req.Message)
	if !status.Sent {
		writeJSON(w, http.StatusBadGateway, map[string]any{
			"error":  status.Error,
			"status": status,
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"message": "Test WhatsApp message sent successfully",
		"status":  status,
	})
}

func maskSecret(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return ""
	}
	if len(s) <= 8 {
		return "••••••••"
	}
	return s[:4] + "••••" + s[len(s)-4:]
}
