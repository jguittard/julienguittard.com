#!/usr/bin/env bash
# Déploiement S3 + invalidation CloudFront
# Prérequis : AWS CLI configurée, variables ci-dessous renseignées.
set -euo pipefail

BUCKET="${BUCKET:-julienguittard.com-site}"
DISTRIBUTION_ID="${DISTRIBUTION_ID:-CHANGE_ME}"

# Assets fingerprintés par Astro (_astro/*) : cache long
aws s3 sync dist/ "s3://${BUCKET}" \
  --delete \
  --exclude "*" --include "_astro/*" \
  --cache-control "public,max-age=31536000,immutable"

# HTML et reste : cache court, revalidation
aws s3 sync dist/ "s3://${BUCKET}" \
  --delete \
  --exclude "_astro/*" \
  --cache-control "public,max-age=300,must-revalidate"

aws cloudfront create-invalidation \
  --distribution-id "${DISTRIBUTION_ID}" \
  --paths "/*"

echo "✅ Déployé sur https://julienguittard.com"
