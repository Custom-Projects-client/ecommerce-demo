#!/bin/sh
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "Seeding demo data if the database is empty..."
  node dist/prisma/seed/index.js --if-empty
fi

exec node dist/src/server.js
