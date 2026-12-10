#!/usr/bin/env bash
set -euo pipefail

# Deploy the Go backend to Google Cloud Run from ./backend.
# Usage:
#   GCP_PROJECT_ID=my-project GCP_REGION=asia-south1 SERVICE_NAME=ntat-api ./deploy/deploy-backend.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
REGION="${GCP_REGION:-asia-south1}"
SERVICE_NAME="${SERVICE_NAME:-ntat-api}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Error: Set GCP_PROJECT_ID or run 'gcloud config set project <PROJECT_ID>'." >&2
  exit 1
fi

echo "Deploying '${SERVICE_NAME}' to Cloud Run (project=${PROJECT_ID}, region=${REGION})..."

gcloud run deploy "${SERVICE_NAME}" \
  --source "${ROOT_DIR}/backend" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --cpu 1 \
  --memory 512Mi \
  --min-instances 0 \
  --max-instances 5 \
  --timeout 60

echo
echo "Deployment finished. Next, configure your runtime environment variables / secrets in Cloud Run:"
echo "  DATABASE_URL, JWT_SECRET, ADMIN_ID, ADMIN_EMAIL, ADMIN_PASSWORD, ALLOWED_ORIGIN,"
echo "  R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL"
