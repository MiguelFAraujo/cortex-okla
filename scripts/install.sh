#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

command -v docker >/dev/null || { echo "Docker is required. Install Docker Engine first." >&2; exit 1; }
docker compose version >/dev/null

mkdir -p runtime/data config
chmod 700 runtime config
if [[ ! -f .env ]]; then
  cp .env.example .env
  chmod 600 .env
  echo "Created .env from .env.example. Review it before exposing this service."
fi

api_port="$(sed -n 's/^CORTEX_API_PORT=//p' .env | head -n1)"
api_port="${api_port:-8090}"
printf 'Building and starting Cortex-OKLA...\n'
docker compose up -d --build

healthy=0
for attempt in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${api_port}/api/v1/health" >/dev/null 2>&1; then
    healthy=1
    break
  fi
  sleep 2
done
if [[ "$healthy" != 1 ]]; then
  docker compose logs --tail=80 cortex-api >&2
  echo "Cortex API did not become healthy." >&2
  exit 1
fi

docker compose exec -T cortex-api python3 /app/memory_v2/init_memory.py
"$ROOT/scripts/install-autoupdate.sh"

web_port="$(sed -n 's/^CORTEX_WEB_PORT=//p' .env | head -n1)"
web_port="${web_port:-3000}"
cat <<EOF
Cortex-OKLA is running.
Web:    http://localhost:${web_port}
API:    http://localhost:${api_port}/api/v1/health
Update: systemd user timer enabled (daily release check)
EOF
