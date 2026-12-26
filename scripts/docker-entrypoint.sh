#!/bin/sh
set -e
if [ -n "$DATABASE_URL" ]; then
  npx prisma db push --skip-generate
  if [ "$SEED_ON_BOOT" = "true" ]; then
    npm run seed:phases || true
  fi
fi
# On free PaaS tiers with only a web service, set RUN_WORKER_IN_WEB=true to run the scheduler in the background.
if [ "$RUN_WORKER_IN_WEB" = "true" ] && [ "$1" = "npm" ] && [ "$2" = "run" ] && [ "$3" = "start" ]; then
  npm run worker &
  exec npm run start
fi
exec "$@"