#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="MiguelFAraujo/cortex-okla"
cd "$ROOT"

for tool in git curl jq docker tar python3; do
  command -v "$tool" >/dev/null || { echo "Required command missing: $tool" >&2; exit 1; }
done
docker compose version >/dev/null

latest_tag="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" | jq -er '.tag_name')"
latest_version="${latest_tag#v}"
current_version="$(tr -d '[:space:]' < VERSION)"
if [[ ! "$latest_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ || ! "$current_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Refusing unexpected version: current=$current_version release=$latest_tag" >&2
  exit 1
fi
if [[ "$current_version" == "$latest_version" ]]; then
  echo "Already at Cortex-OKLA $current_version"
  exit 0
fi
if ! python3 -c 'import sys; current=tuple(map(int, sys.argv[1].split("."))); latest=tuple(map(int, sys.argv[2].split("."))); sys.exit(0 if current < latest else 1)' "$current_version" "$latest_version"; then
  echo "Current version $current_version is newer than latest release $latest_version; skipping downgrade."
  exit 0
fi
if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo "Tracked local changes found; refusing automatic update." >&2
  exit 1
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p runtime/backups
if [[ -d runtime/data ]]; then
  tar -czf "runtime/backups/data-${stamp}.tar.gz" -C runtime data
fi
previous_ref="$(git rev-parse HEAD)"
git fetch --no-tags origin "refs/tags/${latest_tag}:refs/tags/${latest_tag}"

rollback() {
  echo "Update failed; restoring source revision ${previous_ref}." >&2
  git checkout --detach "$previous_ref"
  docker compose build
  docker compose up -d --remove-orphans
}

git checkout --detach "$latest_tag"
if ! docker compose build --pull || ! docker compose up -d --remove-orphans; then
  rollback
  exit 1
fi

healthy=0
for attempt in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$(grep '^CORTEX_API_PORT=' .env | cut -d= -f2)/api/v1/health" >/dev/null; then
    healthy=1
    break
  fi
  sleep 2
done
if [[ "$healthy" != 1 ]]; then
  rollback
  exit 1
fi

echo "Updated Cortex-OKLA from ${current_version} to ${latest_version}. Data backup: runtime/backups/data-${stamp}.tar.gz"
