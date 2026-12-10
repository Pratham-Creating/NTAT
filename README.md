# Neena Tools & Traders (Kale Taps)

Enquiry-first B2B machine tools website for **Neena Tools & Traders** (*Popularly known as Kale Taps*), covering Threading Taps, Drills, Endmills, and Carbide Inserts with **New** and **Old / Surplus** condition selection.

## Stack
- **Frontend**: React + JavaScript (Vite), React Router, Three.js, GSAP
- **Backend**: Go (`net/http` + `pgx/v5` + `golang-jwt/jwt/v5` + `bcrypt`)
- **Database**: PostgreSQL (auto-migrated & seeded on backend startup)

## Default Admin Credentials
- **Admin ID**: `KT-ADMIN` (or email `admin@kaletaps.com`)
- **Password**: `KaleTaps@2026`
*(Configurable via `ADMIN_ID`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in `.env`)*

## Running Locally

### 1. Start PostgreSQL & Backend
With Docker Compose:
```bash
docker compose up -d postgres
```
Or point `DATABASE_URL` to any running PostgreSQL instance, then start the Go API:
```bash
cd backend
cp ../.env.example .env # optional, or export env vars
DATABASE_URL="postgres://postgres:postgres@localhost:5432/ntat_db?sslmode=disable" go run ./cmd/server
```
On first boot, the Go server creates all tables (`users`, `categories`, `subcategories`, `products`, `enquiries`, `enquiry_items`, `site_settings`) and seeds starter categories, subcategories, tools, shop locations, and the admin account.

### 2. Start React Frontend
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server runs at `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:8080`.

## WhatsApp Enquiry Notifications
When an enquiry is submitted (single product page, Enquiry Cart, or Contact page), the backend sends two WhatsApp messages:
1. Confirmation to the customer's phone with the enquiry code and requested products.
2. Alert to the admin's WhatsApp number (`contact_info.whatsapp` or `ADMIN_WHATSAPP_NUMBER`) with the customer's contact details and requested products.

Configure credentials either via environment variables (see `.env.example`) or directly in **Admin Dashboard → Website & Locations → WhatsApp Enquiry Notifications**:
- **Meta WhatsApp Cloud API (Recommended)**: Set `WHATSAPP_META_PHONE_NUMBER_ID` and `WHATSAPP_META_ACCESS_TOKEN` (optional `WHATSAPP_META_API_VERSION`, default `v21.0`).
- **Twilio WhatsApp API**: Set `WHATSAPP_TWILIO_ACCOUNT_SID`, `WHATSAPP_TWILIO_AUTH_TOKEN`, and `WHATSAPP_TWILIO_FROM_NUMBER`.

## Production Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete setup guide covering **Neon PostgreSQL**, **Cloudflare R2** (product image storage), **Google Cloud Run** (Go backend), and **Cloudflare Pages / Workers** (React frontend).
