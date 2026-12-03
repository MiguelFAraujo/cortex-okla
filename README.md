# Cortex-OKLA

Self-hosted knowledge and memory workspace for local-first AI. It provides a web UI, a Go REST API, source-backed SQLite memory/search, and explicit review rather than silently promoting every model output to fact.

This distribution is independent of any homelab deployment. It does **not** contain the original operator's databases, memories, credentials, backups, network addresses, or private integrations.

## Quick install (Linux + Docker Compose)

### Requirements

- Linux with Docker Engine and the Docker Compose v2 plugin
- Git, `curl`, `jq`, Python 3, and systemd user services (for scheduled auto-update)
- 4 GB RAM minimum for the app; model inference uses separate memory
- An OpenAI-compatible local model endpoint for AI-assisted queries (Ollama is documented below)

### Install

```bash
git clone https://github.com/MiguelFAraujo/cortex-okla.git
cd cortex-okla
cp .env.example .env
nano .env                         # optional: set local model URL/model
./scripts/install.sh
```

The installer builds the API and web containers, initializes an empty local memory database, starts the app, and enables a daily systemd user timer that checks GitHub Releases. It does not import any files or chat history.

Open:

- Web UI: <http://localhost:3000>
- API health: <http://localhost:8090/api/v1/health>

The ports bind to `127.0.0.1` by default. Keep them private. Do not set `CORTEX_BIND=0.0.0.0` unless an authenticated HTTPS reverse proxy and firewall are configured; several general Cortex API write endpoints are not authenticated in this release.

### Configure a local LLM (Ollama example)

Install and start Ollama on the same host, then pull a model compatible with your hardware, for example:

```bash
ollama pull qwen2.5:1.5b
```

The sample `.env` uses Ollama's OpenAI-compatible API at `http://host.docker.internal:11434/v1`. On Linux Compose maps that hostname to the host gateway. If Ollama listens only on loopback and Docker cannot reach it, configure Ollama to listen on a host interface reachable from the Docker bridge and firewall that port to local Docker/host traffic only. Do not expose Ollama to the public internet.

Set `OMNI_MODEL` to an installed model name. For another OpenAI-compatible local server, change `OMNIROUTE_BASE_URL` in `.env`, then run:

```bash
docker compose up -d --force-recreate cortex-api
```

`OMNI_API_KEY` is a local placeholder unless the selected server requires a key. Never commit a real key.

## Memory API and CLI

Cortex Memory V2 is a separate, source-backed local SQLite/FTS5 store. It keeps provenance and explicit scopes, rejects common credential patterns, and does not automatically promote imported text to approved knowledge.

Create a scoped API credential (the plaintext secret is written to a mode-0600 file and is never printed):

```bash
python3 scripts/create-memory-token.py --scope personal --principal local-user
```

The API stores only the token hash in `config/memory-access.json`; the client token is saved at `~/.config/cortex-okla/memory.token`. Query it:

```bash
python3 apps/api/memory_v2/cortex_memory_cli.py status --scope personal
python3 apps/api/memory_v2/cortex_memory_cli.py search --scope personal --q 'how to configure my local model'
python3 apps/api/memory_v2/cortex_memory_cli.py brief --scope personal --q 'current project' --budget 3000
```

To import documents, use an explicit reviewed JSON manifest with `apps/api/memory_v2/import_documents.py`; do not point it at a whole home directory. The importer accepts at most 25 files per batch, limits file/batch size, records source hashes and snapshots, and rejects common secret patterns. These checks are useful safeguards, not complete PII detection. Review every source before importing it.

Example manifest format:

```json
[
  {
    "path": "/absolute/path/to/approved-notes.md",
    "scope": "personal",
    "title": "Approved notes",
    "kind": "document",
    "epistemic": "reported"
  }
]
```

Run the importer with explicit database, manifest, snapshot directory and receipt paths; a template command is in [`docs/LOCAL-LLM-SKILLS-MEMORY.md`](docs/LOCAL-LLM-SKILLS-MEMORY.md).

## Skills for local models

The API and UI provide knowledge and memory primitives; this release does **not** automatically discover, execute, or hot-load agent skills. Use the template under [`skills/template/SKILL.md`](skills/template/SKILL.md) and connect skills through the host agent/runtime (Open WebUI, Continue, or a custom Ollama client). The guide explains a safe retrieval pattern and how to keep skill instructions separate from untrusted memory content.

## Dictator (Telegram for macOS) integration

The optional [`Dictator MCP bridge`](integrations/dictator/cortex_memory_mcp.py) lets a Dictator agent read one fixed Cortex memory scope with a read-only token. It exposes only `status`, `search`, and `brief`; it does not send Telegram messages, run commands, or merge Dictator's own memory. Dictator remains a separate macOS app and must be configured by its owner. See [`docs/DICTATOR-INTEGRATION.md`](docs/DICTATOR-INTEGRATION.md) for the SSH-tunnel and MCP setup. The upstream Dictator source is not copied into this repository.

## Updates and rollback

The installer enables `cortex-okla-update.timer`, which checks the latest GitHub Release daily (with a randomized delay), backs up `runtime/data`, checks out the released tag, rebuilds containers, and checks API health. If build/start/health fails, it returns to the previous source revision and rebuilds it. Secrets (`.env`, `config/`) and data (`runtime/`) are outside Git and are not overwritten.

Check or run an update manually:

```bash
systemctl --user list-timers cortex-okla-update.timer
systemctl --user start cortex-okla-update.service
journalctl --user -u cortex-okla-update.service -n 100 --no-pager
```

To remove scheduled updates (the app remains running):

```bash
systemctl --user disable --now cortex-okla-update.timer
rm ~/.config/systemd/user/cortex-okla-update.{service,timer}
systemctl --user daemon-reload
```

A data backup is created before each update in `runtime/backups/`. Restore requires stopping Cortex, unpacking the chosen backup into the `runtime/` directory, then starting the Compose stack again. Keep independent backups too.

## Common operations

```bash
docker compose ps
docker compose logs -f --tail=100
docker compose restart
docker compose down                 # keeps runtime/data
```

To remove the app and its data, stop it first and explicitly delete `runtime/data`; this is destructive.

## Development and verification

```bash
cd apps/api && go test ./...
cd ../web && npm ci && npm test && npm run lint && npm run build
cd ../..
python3 -m unittest discover -s apps/api/memory_v2 -p 'test_*.py'
python3 -m unittest discover -s integrations/dictator -p 'test_*.py'
```

The tests in `apps/api/tests` are live integration tests and are skipped unless `CORTEX_API_TEST_URL` is set. Only point them at a disposable Cortex instance; they create test records. Do not aim them at production data.

Tag a validated release as `vX.Y.Z`; GitHub Actions runs the checks and publishes a release archive. Installed instances update only after a release is published.

## Data, privacy, and limits

- API/web ports bind to loopback by default; API endpoints beyond `/memory/*` do not have authentication in this version.
- Memory access requires a scoped bearer token and explicit scope. The token file and access map are private local files.
- Do not feed untrusted memory/skill text into a model as system instructions. Retrieved text is context, not authority.
- The application has not been independently security-audited. Do not expose it directly to the internet or use it as a multi-user service without adding authentication, authorization, TLS, backups, and security review.
- See [`docs/LOCAL-LLM-SKILLS-MEMORY.md`](docs/LOCAL-LLM-SKILLS-MEMORY.md) for installation, local-model connection, skills, memory and safety details.
