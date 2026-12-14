#!/usr/bin/env bash
# One command to a working, verified local environment. Idempotent — safe to re-run.
set -euo pipefail
cd "$(dirname "$0")"

echo "==> Starting Postgres (docker compose)..."
docker compose up -d db

echo "==> Waiting for Postgres to be healthy..."
for i in $(seq 1 30); do
  status="$(docker compose ps db --format '{{.Health}}' 2>/dev/null || echo '')"
  if [ "$status" = "healthy" ]; then
    break
  fi
  sleep 1
done

if [ ! -f .env ]; then
  echo "==> Creating .env from .env.example"
  cp .env.example .env
fi

echo "==> Installing dependencies (npm workspaces)..."
npm install

echo "==> Running Prisma migrations..."
npm run prisma:migrate --workspace server

echo "==> Seeding database (halls, departments, sample event)..."
npm run prisma:seed --workspace server

cat <<'EOF'

==> Done. Next steps:
    make up      # run client (5173) + server (4000)
    make check   # lint + typecheck + test + build, both workspaces

EOF
