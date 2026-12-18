#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

# Ensure writable framework directories exist on ephemeral containers
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

# Warn clearly if APP_KEY is missing in Render env vars
if [ -z "${APP_KEY:-}" ]; then
  echo "WARNING: APP_KEY is not set! Generating an ephemeral key for this boot. Set APP_KEY in Render Environment Variables for persistent tokens."
  export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
fi

echo "==> Caching Laravel configuration and routes..."
php artisan config:clear
php artisan route:clear
php artisan config:cache
php artisan route:cache

echo "==> Running database migrations..."
MAX_RETRIES=3
RETRY=1
until php artisan migrate --force; do
  if [ "$RETRY" -ge "$MAX_RETRIES" ]; then
    echo "ERROR: Database migration failed after ${MAX_RETRIES} attempts."
    exit 1
  fi
  echo "Migration attempt ${RETRY} failed (database may be waking up). Retrying in 5s..."
  RETRY=$((RETRY + 1))
  sleep 5
done

# Optional idempotent seed on initial deployment (set RUN_SEEDER=true in Render env vars)
if [ "${RUN_SEEDER:-false}" = "true" ]; then
  echo "==> Seeding default admin, loyalty settings, and sample vehicles..."
  php artisan db:seed --force
fi

PORT="${PORT:-8000}"
echo "==> Starting Laravel API server on 0.0.0.0:${PORT}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT}"
