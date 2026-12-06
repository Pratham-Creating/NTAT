package models

import (
	"encoding/json"
	"time"
)

type User struct {
	ID           int       `json:"id"`
	AdminID      string    `json:"admin_id"`
	Email        string    `json:"email"`
	Name         string    `json:"name"`
	Phone        string    `json:"phone"`
	CompanyName  string    `json:"company_name"`
	City         string    `json:"city"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Category struct {
	ID            int           `json:"id"`
	Name          string        `json:"name"`
	Slug          string        `json:"slug"`
	Description   string        `json:"description"`
	ToolType      string        `json:"tool_type"`
	SortOrder     int           `json:"sort_order"`
	ProductCount  int           `json:"product_count,omitempty"`
	Subcategories []Subcategory `json:"subcategories,omitempty"`
	CreatedAt     time.Time     `json:"created_at"`
}

type Subcategory struct {
	ID           int       `json:"id"`
	CategoryID   int       `json:"category_id"`
	CategoryName string    `json:"category_name,omitempty"`
	Name         string    `json:"name"`
	Slug         string    `json:"slug"`
	Description  string    `json:"description"`
	SortOrder    int       `json:"sort_order"`
	ProductCount int       `json:"product_count,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
}

type Product struct {
	ID                    int               `json:"id"`
	CategoryID            int               `json:"category_id"`
	CategoryName          string            `json:"category_name,omitempty"`
	CategorySlug          string            `json:"category_slug,omitempty"`
	SubcategoryID         *int              `json:"subcategory_id"`
	SubcategoryName       string            `json:"subcategory_name,omitempty"`
	SubcategorySlug       string            `json:"subcategory_slug,omitempty"`
	Name                  string            `json:"name"`
	Slug                  string            `json:"slug"`
	SKU                   string            `json:"sku"`
	Brand                 string            `json:"brand"`
	ShortDescription      string            `json:"short_description"`
	Description           string            `json:"description"`
	ImageURL              string            `json:"image_url"`
	GalleryURLs           []string          `json:"gallery_urls"`
	PriceNew              float64           `json:"price_new"`
	PriceOld              float64           `json:"price_old"`
	ConditionAvailability string            `json:"condition_availability"` // "new", "old", "both"
	Specs                 map[string]string `json:"specs"`
	IsFeatured            bool              `json:"is_featured"`
	IsActive              bool              `json:"is_active"`
	CreatedAt             time.Time         `json:"created_at"`
	UpdatedAt             time.Time         `json:"updated_at"`
}

type Enquiry struct {
	ID                   int           `json:"id"`
	UserID               *int          `json:"user_id,omitempty"`
	EnquiryCode          string        `json:"enquiry_code"`
	EnquiryType          string        `json:"enquiry_type"` // "single", "cart", "general"
	CustomerName         string        `json:"customer_name"`
	CompanyName          string        `json:"company_name"`
	Phone                string        `json:"phone"`
	Email                string        `json:"email"`
	City                 string        `json:"city"`
	Message              string        `json:"message"`
	Status               string        `json:"status"` // "new", "contacted", "quoted", "closed"
	AdminNotes           string        `json:"admin_notes"`
	WhatsAppProvider     string        `json:"whatsapp_provider"`
	WhatsAppCustomerSent bool          `json:"whatsapp_customer_sent"`
	WhatsAppAdminSent    bool          `json:"whatsapp_admin_sent"`
	WhatsAppError        string        `json:"whatsapp_error"`
	Items                []EnquiryItem `json:"items"`
	CreatedAt            time.Time     `json:"created_at"`
	UpdatedAt            time.Time     `json:"updated_at"`
}

type CartItem struct {
	ID                    int       `json:"id"`
	UserID                int       `json:"user_id"`
	ProductID             int       `json:"product_id"`
	Slug                  string    `json:"slug"`
	Name                  string    `json:"name"`
	SKU                   string    `json:"sku"`
	Brand                 string    `json:"brand"`
	ImageURL              string    `json:"image_url"`
	PriceNew              float64   `json:"price_new"`
	PriceOld              float64   `json:"price_old"`
	ConditionAvailability string    `json:"condition_availability"`
	SelectedCondition     string    `json:"selected_condition"`
	Quantity              int       `json:"quantity"`
	CreatedAt             time.Time `json:"created_at"`
	UpdatedAt             time.Time `json:"updated_at"`
}

type EnquiryItem struct {
	ID                int     `json:"id"`
	EnquiryID         int     `json:"enquiry_id"`
	ProductID         *int    `json:"product_id"`
	ProductName       string  `json:"product_name"`
	ProductSKU        string  `json:"product_sku"`
	SelectedCondition string  `json:"selected_condition"` // "new" or "old"
	Quantity          int     `json:"quantity"`
	QuotedUnitPrice   float64 `json:"quoted_unit_price"`
}

type SiteSetting struct {
	Key       string          `json:"key"`
	Value     json.RawMessage `json:"value"`
	UpdatedAt time.Time       `json:"updated_at"`
}
