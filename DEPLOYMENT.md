# Production Deployment Guide

This project is configured for a four-part production stack:

| Layer | Service | Purpose |
| --- | --- | --- |
| **Database** | **Neon** | Serverless PostgreSQL (`pgx/v5`) |
| **Product Media** | **Cloudflare R2** | Zero-egress CDN storage for uploaded product & shop images |
| **Go Backend** | **Google Cloud Run** | Containerized Go API (`backend/Dockerfile`) |
| **Frontend** | **Cloudflare Pages / Workers** | Vite + React SPA (`frontend/dist`) |

---

## 1. Set Up Neon PostgreSQL

1. Create a project in the [Neon Console](https://console.neon.tech) (choose a region close to your Cloud Run region, e.g. Singapore or Mumbai/AWS ap-south-1).
2. Copy the **pooled** connection string (contains `-pooler` and `?sslmode=require`):
   ```text
   postgresql://neondb_owner:<PASSWORD>@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require
   ```
3. Tables, indexes, default categories/products, and the admin account are automatically created and seeded on first backend boot (`backend/internal/db/migrations.sql` and `seed.go`).

> **Note:** `backend/internal/db/db.go` uses `MinConns = 0` and a 15-second startup ping timeout so Neon branches can auto-suspend when idle and wake cleanly on Cloud Run cold starts.

---

## 2. Set Up Cloudflare R2 for Product Images

1. In the **Cloudflare Dashboard → R2 Object Storage**, create a bucket (e.g. `ntat-media`).
2. Enable public access on the bucket:
   - **Recommended:** Attach a custom domain (e.g. `https://cdn.kaletaps.com`), **or**
   - Enable the managed `r2.dev` public URL (e.g. `https://pub-xxxxxxxxxxxxxxxx.r2.dev`).
3. Create an **R2 API Token** (**Manage R2 API Tokens → Create API Token**) with **Object Read & Write** permission scoped to your bucket, and save:
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET_NAME`
   - `R2_PUBLIC_URL` (no trailing slash)
4. *(Optional)* Add a CORS policy to the R2 bucket in **Bucket → Settings → CORS Policy** if you ever fetch images via `fetch()`/`canvas` from the browser:
   ```json
   [
     {
       "AllowedOrigins": ["https://your-domain.com", "https://*.pages.dev"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```

### Upload Existing Local Product Images to Cloudflare R2

If you uploaded product images locally into `backend/uploads/` (or want seeded `/images/*` copies in R2 too), run the included sync utility from `backend/`:

```bash
cd backend

export DATABASE_URL="postgresql://neondb_owner:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
export R2_ACCOUNT_ID="your-cloudflare-account-id"
export R2_ACCESS_KEY_ID="your-r2-access-key-id"
export R2_SECRET_ACCESS_KEY="your-r2-secret-access-key"
export R2_BUCKET_NAME="ntat-media"
export R2_PUBLIC_URL="https://cdn.kaletaps.com"
export R2_KEY_PREFIX="products"

# Preview first
go run ./cmd/sync-r2 -include-static -update-db -dry-run

# Upload local uploads + static product/shop images to R2 and update Neon DB URLs
go run ./cmd/sync-r2 -include-static -update-db
```

From this point forward, any image uploaded in **Admin Dashboard → Products** or **Website & Locations** is automatically uploaded to Cloudflare R2 and stored with its CDN URL.

---

## 3. Deploy the Go Backend to Google Cloud Run

1. Authenticate and select your Google Cloud project:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_GCP_PROJECT_ID
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
   ```
2. Deploy the service (first deploy can set temporary `ALLOWED_ORIGIN=*` until your Cloudflare frontend URL is known):
   ```bash
   chmod +x deploy/deploy-backend.sh
   GCP_PROJECT_ID=YOUR_GCP_PROJECT_ID GCP_REGION=asia-south1 SERVICE_NAME=ntat-api ./deploy/deploy-backend.sh
   ```
3. Set your production environment variables (or Secret Manager secrets) on the Cloud Run service:
   ```bash
   gcloud run services update ntat-api \
     --region asia-south1 \
     --set-env-vars "DATABASE_URL=postgresql://...,JWT_SECRET=REPLACE_WITH_64_CHAR_RANDOM_SECRET,ADMIN_ID=KT-ADMIN,ADMIN_EMAIL=admin@kaletaps.com,ADMIN_PASSWORD=REPLACE_STRONG_PASSWORD,ALLOWED_ORIGIN=*,R2_ACCOUNT_ID=...,R2_ACCESS_KEY_ID=...,R2_SECRET_ACCESS_KEY=...,R2_BUCKET_NAME=ntat-media,R2_PUBLIC_URL=https://cdn.kaletaps.com,R2_KEY_PREFIX=products"
   ```
4. Verify the Cloud Run URL:
   ```bash
   curl https://YOUR-CLOUD-RUN-URL/api/health
   curl https://YOUR-CLOUD-RUN-URL/api/health/ready
   ```
   Confirm `/api/health` returns `"storage":"r2"` and `/api/health/ready` returns `"database":"ok"`.

---

## 4. Deploy the Frontend to Cloudflare

### Option A: Cloudflare Pages (Git Integration — Recommended)

1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select your repository and configure:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add **Environment variables** (Production & Preview):
   - `VITE_API_URL` = `https://YOUR-CLOUD-RUN-URL` (no trailing slash)
   - *(Optional)* `VITE_MEDIA_URL` = `https://cdn.kaletaps.com`
4. Deploy! `frontend/public/_redirects` handles SPA client-side routing (`/* /index.html 200`), and `frontend/public/_headers` sets immutable CDN caching for `/assets/*` and `/hero-frames/*`.

### Option B: Direct CLI Deploy (`wrangler`)

- **Cloudflare Pages:**
  ```bash
  chmod +x deploy/deploy-frontend.sh
  VITE_API_URL=https://YOUR-CLOUD-RUN-URL CF_PAGES_PROJECT=ntat-kale-taps ./deploy/deploy-frontend.sh
  ```
- **Cloudflare Workers Static Assets** (uses `frontend/wrangler.jsonc`):
  ```bash
  cd frontend
  VITE_API_URL=https://YOUR-CLOUD-RUN-URL npm run build
  npx wrangler deploy
  ```

---

## 5. Lock Down CORS on Cloud Run

Once your Cloudflare frontend domain(s) are live, update `ALLOWED_ORIGIN` on Cloud Run (comma-separated origins and `*.pages.dev` preview wildcards are supported):

```bash
gcloud run services update ntat-api \
  --region asia-south1 \
  --update-env-vars "ALLOWED_ORIGIN=https://kaletaps.com,https://www.kaletaps.com,https://ntat-kale-taps.pages.dev,https://*.ntat-kale-taps.pages.dev"
```

## 6. Post-Deploy Verification Checklist

- [ ] `GET /api/health` returns `{"status":"ok","service":"neena-tools-api","storage":"r2"}`
- [ ] `GET /api/health/ready` returns `{"status":"ready","database":"ok","storage":"r2"}`
- [ ] Frontend loads all routes (`/`, `/shop`, `/products`, `/cart`, `/login`, `/admin`) directly on refresh without 404s
- [ ] Sign in to `/admin`, upload a product image, and verify the resulting `image_url` starts with your `R2_PUBLIC_URL`
- [ ] Submit a test enquiry and confirm it persists in Neon PostgreSQL

---

## 7. Automatic Deployments on GitHub Push

GitHub Actions workflows are included in `.github/workflows/deploy-frontend.yml` and `.github/workflows/deploy-backend.yml` (triggered on pushes to `main` or `V3`):

- To enable **automatic frontend updates** on GitHub push: add repository secret `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit + Zone/DNS Edit permissions) in **GitHub → Settings → Secrets and variables → Actions**.
- To enable **automatic backend updates** on GitHub push: add repository secret `GCP_SA_KEY` (service account JSON with Cloud Run Admin, Cloud Build Editor, Artifact Registry Writer, and Service Account User roles) in **GitHub → Settings → Secrets and variables → Actions**.
