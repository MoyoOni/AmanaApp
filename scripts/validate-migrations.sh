#!/usr/bin/env bash
# Applies every migration to an empty database, then fails if the result differs from schema.prisma.
# Uses its own temporary Postgres container, so it never touches an existing database.
set -euo pipefail

cd "$(dirname "$0")/../apps/api"

container=$(docker run --rm -d -e POSTGRES_PASSWORD=postgres -p 127.0.0.1::5432 postgres:15-alpine)
trap 'docker stop -t 1 "$container" >/dev/null' EXIT

# The image runs a temporary server during setup that only listens on its socket, so check over TCP
ready=false
for _ in $(seq 1 60); do
  if docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres; then
    ready=true
    break
  fi
  sleep 0.5
done
if [ "$ready" != true ]; then
  echo "Postgres did not start within 30 seconds." >&2
  exit 1
fi

address=$(docker port "$container" 5432/tcp)
export DATABASE_URL="postgresql://postgres:postgres@${address}/postgres"

pnpm exec prisma migrate deploy

if ! pnpm exec prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --exit-code; then
  echo "The migrations do not match schema.prisma. Run 'pnpm db:migrate' and commit the new migration." >&2
  exit 1
fi

echo "Migrations apply cleanly and match schema.prisma."
