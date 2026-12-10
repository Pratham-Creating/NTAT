#!/usr/bin/env bash
set -euo pipefail

# Build and deploy the React frontend to Cloudflare Pages using Wrangler.
# Usage:
#   VITE_API_URL=https://ntat-api-xxxx.a.run.app CF_PAGES_PROJECT=ntat-kale-taps ./deploy/deploy-frontend.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND_DIR="${ROOT_DIR}/frontend"
PROJECT_NAME="${CF_PAGES_PROJECT:-ntat-kale-taps}"

if [[ -z "${VITE_API_URL:-}" ]]; then
  echo "Error: VITE_API_URL is required (your Google Cloud Run backend URL)." >&2
  exit 1
fi

export VITE_API_URL="${VITE_API_URL%/}"

echo "Building frontend with VITE_API_URL=${VITE_API_URL}..."
cd "${FRONTEND_DIR}"
npm ci
npm run build

echo "Deploying dist/ to Cloudflare Pages project '${PROJECT_NAME}'..."
npx wrangler pages deploy dist --project-name "${PROJECT_NAME}"
