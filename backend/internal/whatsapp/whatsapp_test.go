package whatsapp

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/ntat/kale-taps-backend/internal/config"
	"github.com/ntat/kale-taps-backend/internal/models"
)

func TestNormalizePhone(t *testing.T) {
	cases := []struct {
		raw     string
		cc      string
		wantE16 string
		wantDig string
		wantErr bool
	}{
		{"+91 98220 00112", "91", "+919822000112", "919822000112", false},
		{"9822000112", "91", "+919822000112", "919822000112", false},
		{"09822000112", "91", "+919822000112", "919822000112", false},
		{"whatsapp:+1 (415) 523-8886", "91", "+14155238886", "14155238886", false},
		{"0044 7911 123456", "91", "+447911123456", "447911123456", false},
		{"123", "91", "", "", true},
		{"", "91", "", "", true},
	}

	for _, tc := range cases {
		e164, digits, err := NormalizePhone(tc.raw, tc.cc)
		if tc.wantErr {
			if err == nil {
				t.Errorf("NormalizePhone(%q) expected error, got %s", tc.raw, e164)
			}
			continue
		}
		if err != nil {
			t.Errorf("NormalizePhone(%q) unexpected error: %v", tc.raw, err)
			continue
		}
		if e164 != tc.wantE16 || digits != tc.wantDig {
			t.Errorf("NormalizePhone(%q) = (%s, %s), want (%s, %s)", tc.raw, e164, digits, tc.wantE16, tc.wantDig)
		}
	}
}

func TestMergeConfigs(t *testing.T) {
	env := config.Config{
		AdminWhatsAppNumber:        "+919900011122",
		WhatsAppDefaultCountryCode: "91",
		WhatsAppMetaAccessToken:    "env-token",
		WhatsAppMetaPhoneNumberID:  "env-phone-id",
	}
	eff := MergeConfigs(StoredConfig{}, "+919822000112", env)
	if !eff.Configured || eff.ActiveProvider != ProviderMeta {
		t.Fatalf("expected auto-detected Meta provider, got configured=%v provider=%s", eff.Configured, eff.ActiveProvider)
	}
	if eff.AdminWhatsApp != "+919822000112" {
		t.Fatalf("expected DB admin whatsapp to take precedence, got %s", eff.AdminWhatsApp)
	}

	// Override to Twilio via stored settings
	stored := StoredConfig{
		Provider:         "twilio",
		TwilioAccountSID: "AC123",
		TwilioAuthToken:  "secret",
		TwilioFromNumber: "+14155238886",
	}
	eff2 := MergeConfigs(stored, "", env)
	if !eff2.Configured || eff2.ActiveProvider != ProviderTwilio {
		t.Fatalf("expected Twilio provider, got configured=%v provider=%s", eff2.Configured, eff2.ActiveProvider)
	}
	if eff2.AdminWhatsApp != "+919900011122" {
		t.Fatalf("expected env fallback admin whatsapp, got %s", eff2.AdminWhatsApp)
	}
}

func TestFormatMessages(t *testing.T) {
	enq := models.Enquiry{
		EnquiryCode:  "ENQ-20261204-1234",
		EnquiryType:  "cart",
		CustomerName: "Rajesh Kulkarni",
		CompanyName:  "Precision CNC Works",
		Phone:        "+91 98220 12345",
		Email:        "rajesh@precision.in",
		City:         "Pune",
		Message:      "Need urgent quote",
		Items: []models.EnquiryItem{
			{ProductName: "M10 x 1.5 Spiral Tap", ProductSKU: "KT-TAP-M10", SelectedCondition: "new", Quantity: 5, QuotedUnitPrice: 890},
			{ProductName: "8.5mm Carbide Drill", ProductSKU: "KT-DRL-85", SelectedCondition: "old", Quantity: 2, QuotedUnitPrice: 1650},
		},
	}

	cust := FormatCustomerMessage(enq)
	for _, want := range []string{"ENQ-20261204-1234", "M10 x 1.5 Spiral Tap", "8.5mm Carbide Drill", "sent successfully", "get back to you soon"} {
		if !strings.Contains(cust, want) {
			t.Errorf("customer message missing %q:\n%s", want, cust)
		}
	}

	adm := FormatAdminMessage(enq)
	for _, want := range []string{"ENQ-20261204-1234", "Rajesh Kulkarni", "+91 98220 12345", "M10 x 1.5 Spiral Tap", "8.5mm Carbide Drill", "as soon as possible", "Need urgent quote"} {
		if !strings.Contains(adm, want) {
			t.Errorf("admin message missing %q:\n%s", want, adm)
		}
	}
}

func TestSendEnquiryNotifications_Meta(t *testing.T) {
	var mu sync.Mutex
	received := map[string]string{}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer test-meta-token" {
			t.Errorf("unexpected auth header: %s", r.Header.Get("Authorization"))
		}
		if r.URL.Path != "/v21.0/123456789/messages" {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		var body struct {
			To   string `json:"to"`
			Text struct {
				Body string `json:"body"`
			} `json:"text"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Fatalf("decode meta body: %v", err)
		}
		mu.Lock()
		received[body.To] = body.Text.Body
		mu.Unlock()

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"messages":[{"id":"wamid.test123"}]}`))
	}))
	defer srv.Close()

	eff := EffectiveConfig{
		ActiveProvider:     ProviderMeta,
		Configured:         true,
		DefaultCountryCode: "91",
		AdminWhatsApp:      "+91 98220 00112",
		MetaAccessToken:    "test-meta-token",
		MetaPhoneNumberID:  "123456789",
		MetaAPIVersion:     "v21.0",
		MetaBaseURL:        srv.URL,
	}

	enq := models.Enquiry{
		EnquiryCode:  "ENQ-20261204-5555",
		EnquiryType:  "single",
		CustomerName: "Amit Deshmukh",
		Phone:        "9811122233",
		Items: []models.EnquiryItem{
			{ProductName: "M8 Gun Tap", ProductSKU: "KT-TAP-M8SP", SelectedCondition: "new", Quantity: 3},
		},
	}

	res := SendEnquiryNotifications(context.Background(), eff, srv.Client(), enq)
	if !res.Configured || res.Provider != ProviderMeta {
		t.Fatalf("unexpected result metadata: %+v", res)
	}
	if !res.Customer.Sent || res.Customer.MessageID != "wamid.test123" {
		t.Fatalf("expected customer message sent, got %+v", res.Customer)
	}
	if !res.Admin.Sent || res.Admin.MessageID != "wamid.test123" {
		t.Fatalf("expected admin message sent, got %+v", res.Admin)
	}

	if !strings.Contains(received["919811122233"], "sent successfully") {
		t.Errorf("customer payload unexpected: %s", received["919811122233"])
	}
	if !strings.Contains(received["919822000112"], "Amit Deshmukh") {
		t.Errorf("admin payload unexpected: %s", received["919822000112"])
	}
}

func TestSendEnquiryNotifications_Twilio(t *testing.T) {
	var mu sync.Mutex
	received := map[string]string{}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, pass, ok := r.BasicAuth()
		if !ok || user != "AC999" || pass != "tok999" {
			t.Errorf("unexpected basic auth: %v %s %s", ok, user, pass)
		}
		if r.URL.Path != "/2010-04-01/Accounts/AC999/Messages.json" {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		if err := r.ParseForm(); err != nil {
			t.Fatalf("parse form: %v", err)
		}
		if r.FormValue("From") != "whatsapp:+14155238886" {
			t.Errorf("unexpected From: %s", r.FormValue("From"))
		}
		mu.Lock()
		received[r.FormValue("To")] = r.FormValue("Body")
		mu.Unlock()

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"sid":"SM12345"}`))
	}))
	defer srv.Close()

	eff := EffectiveConfig{
		ActiveProvider:     ProviderTwilio,
		Configured:         true,
		DefaultCountryCode: "91",
		AdminWhatsApp:      "+91 98220 00112",
		TwilioAccountSID:   "AC999",
		TwilioAuthToken:    "tok999",
		TwilioFromNumber:   "whatsapp:+14155238886",
		TwilioBaseURL:      srv.URL,
	}

	enq := models.Enquiry{
		EnquiryCode:  "ENQ-20261204-7777",
		EnquiryType:  "cart",
		CustomerName: "Sneha Patil",
		Phone:        "+91 98220 99887",
		Items: []models.EnquiryItem{
			{ProductName: "CNMG 120408 Insert", ProductSKU: "KT-INS-CNMG12", SelectedCondition: "new", Quantity: 10},
		},
	}

	res := SendEnquiryNotifications(context.Background(), eff, srv.Client(), enq)
	if !res.Customer.Sent || !res.Admin.Sent {
		t.Fatalf("expected both messages sent via Twilio, got %+v", res)
	}
	if !strings.Contains(received["whatsapp:+919822099887"], "CNMG 120408 Insert") {
		t.Errorf("customer message missing product: %s", received["whatsapp:+919822099887"])
	}
	if !strings.Contains(received["whatsapp:+919822000112"], "Sneha Patil") {
		t.Errorf("admin message missing customer: %s", received["whatsapp:+919822000112"])
	}
}

func TestSendViaMeta_ErrorCodeAndNormalization(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v21.0/999888/messages" {
			t.Errorf("expected normalized version path /v21.0/999888/messages, got %s", r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer raw-tok" {
			t.Errorf("expected stripped Bearer prefix, got %q", r.Header.Get("Authorization"))
		}
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"error":{"message":"Re-engagement message","code":131047,"error_data":{"details":"More than 24 hours have passed"}}}`))
	}))
	defer srv.Close()

	eff := EffectiveConfig{
		ActiveProvider:     ProviderMeta,
		Configured:         true,
		DefaultCountryCode: "91",
		MetaAccessToken:    "Bearer raw-tok",
		MetaPhoneNumberID:  "999888",
		MetaAPIVersion:     "21.0",
		MetaBaseURL:        srv.URL,
	}

	st := SendTestMessage(context.Background(), eff, srv.Client(), "9822000112", "hello")
	if st.Sent {
		t.Fatalf("expected failure status, got sent=true")
	}
	if !strings.Contains(st.Error, "code 131047") || !strings.Contains(st.Error, "More than 24 hours have passed") {
		t.Errorf("expected Meta error code and details, got %q", st.Error)
	}
}
