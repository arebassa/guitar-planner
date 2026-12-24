# Guitar Planner MCP server

Lets an external AI assistant (the _Teacher_) read your library. STDIO, runs in Docker, talks only to the REST API (ADR-0078).

Results of practices: `list_practice_history` (finished practices, paged) and `get_practice_results` (configuration, durations, BPM, rating, success criteria, checklist, notes as plain text, skipped exercises). Unknown values are `null`; nothing is aggregated or interpreted.

Tools that add content, never editing or deleting it (retrying with the same name creates nothing): `create_exercise`, `create_variation`, `create_strumming_pattern`, `create_practice_template`, `schedule_practice`.

`schedule_practice` creates nothing when no block of the template could be played. A practice orders its exercises itself: warm-ups first, then by physical intensity (ADR-0030, ADR-0031).

Read tools: `list_practices`, `list_library_items`, `list_exercise_types`, `get_exercise_type_schema`, `search_exercises`, `get_exercise` (with variations), `list_categories`, `list_strumming_patterns`, `list_templates`, `get_template`.

## Requirements

1. Docker Desktop running.
2. The application running: `docker compose up -d` from the repository root.
3. The MCP image built once (again after changing `mcp/package.json`):

```bash
docker compose build mcp
docker compose run --rm --no-deps mcp npm install   # only if dependencies changed: refreshes the volume
```

You need two absolute paths:

- Docker: the output of `which docker` (usually `/usr/local/bin/docker`). Desktop apps may not have your shell's `PATH`.
- `docker-compose.yml`: `<repository>/docker-compose.yml`.

## Codex and ChatGPT Desktop (shared configuration)

The ChatGPT desktop app, Codex CLI and the Codex IDE extension all read `~/.codex/config.toml` ([Codex MCP documentation](https://developers.openai.com/codex/mcp)). Add it once, replacing `/path/to/guitar-planner`:

```toml
[mcp_servers.guitar-planner]
command = "/usr/local/bin/docker"
args = ["compose", "-f", "/path/to/guitar-planner/docker-compose.yml", "run", "--rm", "-T", "--no-deps", "mcp"]
startup_timeout_sec = 30
```

Or from the terminal (then add `startup_timeout_sec` by hand; the default is 10 s):

```bash
codex mcp add guitar-planner -- /usr/local/bin/docker compose -f /path/to/guitar-planner/docker-compose.yml run --rm -T --no-deps mcp
```

### From the ChatGPT desktop app

1. **Settings → MCP servers → Add server**.
2. Name `guitar-planner`, type **STDIO**.
3. Command: `/usr/local/bin/docker`. Arguments, one per item: `compose`, `-f`, `/path/to/guitar-planner/docker-compose.yml`, `run`, `--rm`, `-T`, `--no-deps`, `mcp`.
4. Save, then **Restart**.

Type `/mcp` in the composer to check it is connected, then ask for something like "list my practice templates".

Local MCP servers only work where the app runs on your computer: ChatGPT on the web does not read this file, and cloud-run work may not reach local servers.

## Which data it reads

By default the development application (`http://backend:3000`, inside the Docker network). To point it elsewhere add, under the same server:

```toml
[mcp_servers.guitar-planner.env]
GUITAR_PLANNER_API_URL = "http://host.docker.internal:3001"
```

Port 3001 is the real-use instance. **Do not use it until that instance has been rebuilt and migrated** with the MVP changes.

## Troubleshooting

- `api_unreachable`: the application is not running, or the URL is wrong.
- The server does not start: check Docker is running and run the command by hand; it should print `MCP server ready` on stderr and wait. Stop it with Ctrl+C.

## Development

```bash
docker compose run --rm --no-deps mcp npm run typecheck
docker compose run --rm --no-deps mcp npm test
docker compose run --rm mcp npm run test:live   # against the running API

# The whole journey plays a practice, which cannot be deleted: only against the test database
docker compose run -d --no-deps --name gp-mcp-testdb-api backend sh -c 'set -a; . ./.env.test; set +a; exec npx tsx src/infrastructure/entrypoints/index.ts'
docker compose run --rm --no-deps -e GUITAR_PLANNER_API_URL=http://gp-mcp-testdb-api:3000 -e GUITAR_PLANNER_DISPOSABLE_API=true mcp npx vitest run journey.live
docker rm -f gp-mcp-testdb-api
```
