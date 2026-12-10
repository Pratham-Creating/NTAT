package whatsapp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/models"
)

const (
	ProviderAuto     = ""
	ProviderMeta     = "meta"
	ProviderTwilio   = "twilio"
	ProviderDisabled = "disabled"

	defaultMetaBaseURL   = "https://graph.facebook.com"
	defaultTwilioBaseURL = "https://api.twilio.com"
	defaultAPIVersion    = "v21.0"
)

// StoredConfig holds WhatsApp API credentials persisted in site_settings ("whatsapp_config").
type StoredConfig struct {
	Provider           string `json:"provider"`
	DefaultCountryCode string `json:"default_country_code"`
	MetaAccessToken    string `json:"meta_access_token"`
	MetaPhoneNumberID  string `json:"meta_phone_number_id"`
	MetaAPIVersion     string `json:"meta_api_version"`
	TwilioAccountSID   string `json:"twilio_account_sid"`
	TwilioAuthToken    string `json:"twilio_auth_token"`
	TwilioFromNumber   string `json:"twilio_from_number"`
}

// EffectiveConfig represents the merged runtime configuration (DB overrides env when set).
type EffectiveConfig struct {
	Provider           string
	ActiveProvider     string
	Configured         bool
	DefaultCountryCode string
	AdminWhatsApp      string
	MetaAccessToken    string
	MetaPhoneNumberID  string
	MetaAPIVersion     string
	TwilioAccountSID   string
	TwilioAuthToken    string
	TwilioFromNumber   string
	MetaBaseURL        string
	TwilioBaseURL      string
}

// DeliveryStatus describes the outcome of sending a single WhatsApp message.
type DeliveryStatus struct {
	Attempted bool   `json:"attempted"`
	Sent      bool   `json:"sent"`
	Recipient string `json:"recipient,omitempty"`
	MessageID string `json:"message_id,omitempty"`
	Error     string `json:"error,omitempty"`
}

// NotificationResult captures delivery results for both customer and admin WhatsApp messages.
type NotificationResult struct {
	Configured bool           `json:"configured"`
	Provider   string         `json:"provider,omitempty"`
	Customer   DeliveryStatus `json:"customer"`
	Admin      DeliveryStatus `json:"admin"`
}

// SummaryError returns a compact error string if either message failed.
func (r NotificationResult) SummaryError() string {
	var errs []string
	if r.Customer.Error != "" {
		errs = append(errs, "customer: "+r.Customer.Error)
	}
	if r.Admin.Error != "" {
		errs = append(errs, "admin: "+r.Admin.Error)
	}
	return strings.Join(errs, "; ")
}

// ResolveEffectiveConfig merges database settings (`whatsapp_config`, `contact_info.whatsapp`)
// with environment configuration (`config.Config`). Non-empty DB values take precedence over env.
func ResolveEffectiveConfig(ctx context.Context, pool *pgxpool.Pool, envCfg config.Config) EffectiveConfig {
	var stored StoredConfig
	var adminWhatsApp string

	if pool != nil {
		var rawWA []byte
		err := pool.QueryRow(ctx, `SELECT value FROM site_settings WHERE key = 'whatsapp_config'`).Scan(&rawWA)
		if err == nil && len(rawWA) > 0 {
			_ = json.Unmarshal(rawWA, &stored)
		} else if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			log.Printf("whatsapp: failed to load whatsapp_config setting: %v", err)
		}

		var rawContact []byte
		err = pool.QueryRow(ctx, `SELECT value FROM site_settings WHERE key = 'contact_info'`).Scan(&rawContact)
		if err == nil && len(rawContact) > 0 {
			var contact map[string]any
			if json.Unmarshal(rawContact, &contact) == nil {
				if wa, ok := contact["whatsapp"].(string); ok {
					adminWhatsApp = strings.TrimSpace(wa)
				}
			}
		} else if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			log.Printf("whatsapp: failed to load contact_info setting: %v", err)
		}
	}

	return MergeConfigs(stored, adminWhatsApp, envCfg)
}

// MergeConfigs combines stored DB settings, DB contact WhatsApp, and env config.
func MergeConfigs(stored StoredConfig, dbAdminWhatsApp string, envCfg config.Config) EffectiveConfig {
	eff := EffectiveConfig{
		Provider:           firstNonEmpty(stored.Provider, envCfg.WhatsAppProvider),
		DefaultCountryCode: firstNonEmpty(stored.DefaultCountryCode, envCfg.WhatsAppDefaultCountryCode, "91"),
		AdminWhatsApp:      firstNonEmpty(dbAdminWhatsApp, envCfg.AdminWhatsAppNumber),
		MetaAccessToken:    firstNonEmpty(stored.MetaAccessToken, envCfg.WhatsAppMetaAccessToken),
		MetaPhoneNumberID:  firstNonEmpty(stored.MetaPhoneNumberID, envCfg.WhatsAppMetaPhoneNumberID),
		MetaAPIVersion:     firstNonEmpty(stored.MetaAPIVersion, envCfg.WhatsAppMetaAPIVersion, defaultAPIVersion),
		TwilioAccountSID:   firstNonEmpty(stored.TwilioAccountSID, envCfg.WhatsAppTwilioAccountSID),
		TwilioAuthToken:    firstNonEmpty(stored.TwilioAuthToken, envCfg.WhatsAppTwilioAuthToken),
		TwilioFromNumber:   firstNonEmpty(stored.TwilioFromNumber, envCfg.WhatsAppTwilioFromNumber),
		MetaBaseURL:        defaultMetaBaseURL,
		TwilioBaseURL:      defaultTwilioBaseURL,
	}

	eff.Provider = strings.ToLower(strings.TrimSpace(eff.Provider))
	eff.DefaultCountryCode = digitsOnly(eff.DefaultCountryCode)

	metaReady := eff.MetaAccessToken != "" && eff.MetaPhoneNumberID != ""
	twilioReady := eff.TwilioAccountSID != "" && eff.TwilioAuthToken != "" && eff.TwilioFromNumber != ""

	switch eff.Provider {
	case ProviderDisabled:
		eff.ActiveProvider = ProviderDisabled
		eff.Configured = false
	case ProviderMeta:
		eff.ActiveProvider = ProviderMeta
		eff.Configured = metaReady
	case ProviderTwilio:
		eff.ActiveProvider = ProviderTwilio
		eff.Configured = twilioReady
	default:
		if metaReady {
			eff.ActiveProvider = ProviderMeta
			eff.Configured = true
		} else if twilioReady {
			eff.ActiveProvider = ProviderTwilio
			eff.Configured = true
		}
	}

	return eff
}

// NormalizePhone normalizes user-supplied phone strings into E.164 (`+919822000112`)
// and bare digits (`919822000112`).
func NormalizePhone(raw, defaultCountryCode string) (e164 string, digits string, err error) {
	s := strings.TrimSpace(raw)
	if len(s) >= 9 && strings.EqualFold(s[:9], "whatsapp:") {
		s = strings.TrimSpace(s[9:])
	}
	if s == "" {
		return "", "", errors.New("phone number is empty")
	}

	hasPlus := strings.HasPrefix(s, "+")
	hasIntl00 := strings.HasPrefix(s, "00")
	d := digitsOnly(s)
	if d == "" {
		return "", "", errors.New("phone number contains no digits")
	}

	if hasIntl00 && !hasPlus && len(d) > 2 {
		d = d[2:]
		hasPlus = true
	}

	cc := digitsOnly(defaultCountryCode)
	if !hasPlus {
		d = strings.TrimLeft(d, "0")
		if len(d) == 10 && cc != "" {
			d = cc + d
		}
	}

	if len(d) < 8 || len(d) > 15 {
		return "", "", fmt.Errorf("phone number length (%d digits) is invalid", len(d))
	}

	return "+" + d, d, nil
}

// FormatCustomerMessage builds the WhatsApp confirmation sent to the customer.
func FormatCustomerMessage(enq models.Enquiry) string {
	var b strings.Builder
	name := strings.TrimSpace(enq.CustomerName)
	if name == "" {
		name = "Customer"
	}

	fmt.Fprintf(&b, "Hello %s,\n\n", name)
	if len(enq.Items) > 0 {
		fmt.Fprintf(&b, "Your enquiry (*%s*) for the following product(s) has been sent successfully to *Neena Tools & Traders (Kale Taps)*:\n\n", enq.EnquiryCode)
		for i, it := range enq.Items {
			cond := "New Piece"
			if strings.EqualFold(strings.TrimSpace(it.SelectedCondition), "old") {
				cond = "Old Piece"
			}
			skuPart := ""
			if strings.TrimSpace(it.ProductSKU) != "" {
				skuPart = fmt.Sprintf(" (SKU: %s)", strings.TrimSpace(it.ProductSKU))
			}
			fmt.Fprintf(&b, "%d. %s%s — %s, Qty: %d\n", i+1, it.ProductName, skuPart, cond, it.Quantity)
		}
		b.WriteString("\n")
	} else {
		fmt.Fprintf(&b, "Your enquiry (*%s*) has been sent successfully to *Neena Tools & Traders (Kale Taps)*.\n\n", enq.EnquiryCode)
	}

	b.WriteString("Our team will review stock & pricing and get back to you soon.")
	return b.String()
}

// FormatAdminMessage builds the WhatsApp alert sent to the admin.
func FormatAdminMessage(enq models.Enquiry) string {
	var b strings.Builder
	typeLabel := "Single Product"
	switch enq.EnquiryType {
	case "cart":
		typeLabel = "Enquiry Cart"
	case "general":
		typeLabel = "General Enquiry"
	}

	fmt.Fprintf(&b, "*New Enquiry Alert — %s (%s)*\n\n", enq.EnquiryCode, typeLabel)
	fmt.Fprintf(&b, "An enquiry from *%s* has come regarding the following product(s). Please get back to them as soon as possible.\n\n", enq.CustomerName)

	b.WriteString("*Customer Details:*\n")
	fmt.Fprintf(&b, "• Name: %s\n", enq.CustomerName)
	fmt.Fprintf(&b, "• Phone: %s\n", enq.Phone)
	if strings.TrimSpace(enq.Email) != "" {
		fmt.Fprintf(&b, "• Email: %s\n", strings.TrimSpace(enq.Email))
	}
	if strings.TrimSpace(enq.CompanyName) != "" {
		fmt.Fprintf(&b, "• Workshop/Company: %s\n", strings.TrimSpace(enq.CompanyName))
	}
	if strings.TrimSpace(enq.City) != "" {
		fmt.Fprintf(&b, "• City: %s\n", strings.TrimSpace(enq.City))
	}

	if len(enq.Items) > 0 {
		b.WriteString("\n*Requested Product(s):*\n")
		for i, it := range enq.Items {
			cond := "New Piece"
			if strings.EqualFold(strings.TrimSpace(it.SelectedCondition), "old") {
				cond = "Old Piece"
			}
			skuPart := ""
			if strings.TrimSpace(it.ProductSKU) != "" {
				skuPart = fmt.Sprintf(" (SKU: %s)", strings.TrimSpace(it.ProductSKU))
			}
			pricePart := ""
			if it.QuotedUnitPrice > 0 {
				pricePart = fmt.Sprintf(", Indicative: ₹%.0f", it.QuotedUnitPrice)
			}
			fmt.Fprintf(&b, "%d. %s%s — %s, Qty: %d%s\n", i+1, it.ProductName, skuPart, cond, it.Quantity, pricePart)
		}
	}

	if strings.TrimSpace(enq.Message) != "" {
		fmt.Fprintf(&b, "\n*Customer Notes:* %s", strings.TrimSpace(enq.Message))
	}

	return b.String()
}

// NotifyEnquiry dispatches both the customer confirmation and the admin alert via WhatsApp.
func NotifyEnquiry(ctx context.Context, pool *pgxpool.Pool, envCfg config.Config, enq models.Enquiry) NotificationResult {
	eff := ResolveEffectiveConfig(ctx, pool, envCfg)
	return SendEnquiryNotifications(ctx, eff, nil, enq)
}

// SendEnquiryNotifications sends customer & admin messages using an EffectiveConfig (testable without DB).
func SendEnquiryNotifications(ctx context.Context, eff EffectiveConfig, client *http.Client, enq models.Enquiry) NotificationResult {
	res := NotificationResult{
		Configured: eff.Configured,
		Provider:   eff.ActiveProvider,
	}

	if eff.ActiveProvider == ProviderDisabled {
		res.Customer.Error = "WhatsApp notifications are disabled"
		res.Admin.Error = "WhatsApp notifications are disabled"
		return res
	}

	if !eff.Configured {
		msg := "WhatsApp API credentials are not configured"
		if eff.ActiveProvider == ProviderMeta {
			msg = "Meta WhatsApp Cloud API access token or phone number ID is missing"
		} else if eff.ActiveProvider == ProviderTwilio {
			msg = "Twilio Account SID, Auth Token, or From Number is missing"
		}
		res.Customer.Error = msg
		res.Admin.Error = msg
		return res
	}

	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}

	customerMsg := FormatCustomerMessage(enq)
	adminMsg := FormatAdminMessage(enq)

	var wg sync.WaitGroup
	wg.Add(2)

	go func() {
		defer wg.Done()
		res.Customer = sendSingle(ctx, eff, client, enq.Phone, customerMsg)
	}()

	go func() {
		defer wg.Done()
		if strings.TrimSpace(eff.AdminWhatsApp) == "" {
			res.Admin = DeliveryStatus{
				Attempted: false,
				Sent:      false,
				Error:     "Admin WhatsApp number is not configured",
			}
			return
		}
		res.Admin = sendSingle(ctx, eff, client, eff.AdminWhatsApp, adminMsg)
	}()

	wg.Wait()
	return res
}

// SendTestMessage sends a single diagnostic message using the effective configuration.
func SendTestMessage(ctx context.Context, eff EffectiveConfig, client *http.Client, recipient, message string) DeliveryStatus {
	if !eff.Configured {
		return DeliveryStatus{
			Attempted: false,
			Sent:      false,
			Error:     "WhatsApp provider is not configured. Save Meta Cloud API or Twilio credentials first.",
		}
	}
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}
	if strings.TrimSpace(message) == "" {
		message = "Test alert from Neena Tools & Traders (Kale Taps): WhatsApp enquiry notifications are active."
	}
	return sendSingle(ctx, eff, client, recipient, message)
}

func sendSingle(ctx context.Context, eff EffectiveConfig, client *http.Client, rawRecipient, body string) DeliveryStatus {
	e164, digits, err := NormalizePhone(rawRecipient, eff.DefaultCountryCode)
	if err != nil {
		return DeliveryStatus{
			Attempted: false,
			Sent:      false,
			Recipient: rawRecipient,
			Error:     err.Error(),
		}
	}

	status := DeliveryStatus{
		Attempted: true,
		Recipient: e164,
	}

	var msgID string
	switch eff.ActiveProvider {
	case ProviderMeta:
		msgID, err = sendViaMeta(ctx, eff, client, digits, body)
	case ProviderTwilio:
		msgID, err = sendViaTwilio(ctx, eff, client, e164, body)
	default:
		err = errors.New("no active WhatsApp provider configured")
	}

	if err != nil {
		status.Sent = false
		status.Error = err.Error()
		return status
	}

	status.Sent = true
	status.MessageID = msgID
	return status
}

func sendViaMeta(ctx context.Context, eff EffectiveConfig, client *http.Client, recipientDigits, body string) (string, error) {
	version := strings.TrimSpace(eff.MetaAPIVersion)
	if version == "" {
		version = defaultAPIVersion
	} else if !strings.HasPrefix(version, "v") {
		version = "v" + version
	}
	token := strings.TrimSpace(eff.MetaAccessToken)
	if len(token) >= 7 && strings.EqualFold(token[:7], "bearer ") {
		token = strings.TrimSpace(token[7:])
	}
	baseURL := strings.TrimRight(firstNonEmpty(eff.MetaBaseURL, defaultMetaBaseURL), "/")
	endpoint := fmt.Sprintf("%s/%s/%s/messages", baseURL, url.PathEscape(version), url.PathEscape(eff.MetaPhoneNumberID))

	payload := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                recipientDigits,
		"type":              "text",
		"text": map[string]any{
			"preview_url": false,
			"body":        body,
		},
	}

	rawBody, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(rawBody))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("Meta API request failed: %w", err)
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 16*1024))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var metaErr struct {
			Error struct {
				Message   string `json:"message"`
				Code      int    `json:"code"`
				ErrorData struct {
					Details string `json:"details"`
				} `json:"error_data"`
			} `json:"error"`
		}
		if json.Unmarshal(respBytes, &metaErr) == nil && metaErr.Error.Message != "" {
			if metaErr.Error.ErrorData.Details != "" {
				return "", fmt.Errorf("Meta API (%d, code %d): %s — %s", resp.StatusCode, metaErr.Error.Code, metaErr.Error.Message, metaErr.Error.ErrorData.Details)
			}
			if metaErr.Error.Code != 0 {
				return "", fmt.Errorf("Meta API (%d, code %d): %s", resp.StatusCode, metaErr.Error.Code, metaErr.Error.Message)
			}
			return "", fmt.Errorf("Meta API (%d): %s", resp.StatusCode, metaErr.Error.Message)
		}
		return "", fmt.Errorf("Meta API returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBytes)))
	}

	var okResp struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}
	if json.Unmarshal(respBytes, &okResp) == nil && len(okResp.Messages) > 0 {
		return okResp.Messages[0].ID, nil
	}
	return "", nil
}

func sendViaTwilio(ctx context.Context, eff EffectiveConfig, client *http.Client, recipientE164, body string) (string, error) {
	fromE164, _, err := NormalizePhone(eff.TwilioFromNumber, eff.DefaultCountryCode)
	if err != nil {
		return "", fmt.Errorf("invalid Twilio from number: %w", err)
	}

	baseURL := strings.TrimRight(firstNonEmpty(eff.TwilioBaseURL, defaultTwilioBaseURL), "/")
	endpoint := fmt.Sprintf("%s/2010-04-01/Accounts/%s/Messages.json", baseURL, url.PathEscape(eff.TwilioAccountSID))

	form := url.Values{}
	form.Set("To", "whatsapp:"+recipientE164)
	form.Set("From", "whatsapp:"+fromE164)
	form.Set("Body", body)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.SetBasicAuth(eff.TwilioAccountSID, eff.TwilioAuthToken)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("Twilio API request failed: %w", err)
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 16*1024))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var twErr struct {
			Message string `json:"message"`
			Code    int    `json:"code"`
		}
		if json.Unmarshal(respBytes, &twErr) == nil && twErr.Message != "" {
			return "", fmt.Errorf("Twilio API (%d): %s", resp.StatusCode, twErr.Message)
		}
		return "", fmt.Errorf("Twilio API returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBytes)))
	}

	var okResp struct {
		SID string `json:"sid"`
	}
	if json.Unmarshal(respBytes, &okResp) == nil {
		return okResp.SID, nil
	}
	return "", nil
}

func digitsOnly(s string) string {
	var b strings.Builder
	for _, r := range s {
		if unicode.IsDigit(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if trimmed := strings.TrimSpace(v); trimmed != "" {
			return trimmed
		}
	}
	return ""
}
