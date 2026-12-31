# Guitar Planner MCP server

Lets an external AI assistant (the _Teacher_) read your library. STDIO, runs in Docker, talks only to the REST API (ADR-0078).

Results of practices: `list_practice_history` (finished practices, paged) and `get_practice_results` (configuration, durations, BPM, rating, success criteria, checklist, notes as plain text, skipped exercises). Unknown values are `null`; nothing is aggregated or interpreted.

Tools that add content, never editing or deleting it (retrying with the same name creates nothing): `create_exercise`, `create_variation`, `create_strumming_pattern`, `create_practice_template`, `schedule_practice`, `create_fretboard_preset`.

`schedule_practice` creates nothing when no block of the template could be played. A practice orders its exercises itself: warm-ups first, then by physical intensity (ADR-0030, ADR-0031).

Song accompaniment: the Teacher finds chords (`list_library_items` with kind `chord`, `chord_fingering`, `chord_progression`) and patterns (`list_strumming_patterns`), creates a `chord_progression` exercise with `harmony: "chords"` and its variations (`strummingPatternId`, `bpm`), checks them with `get_effective_config` (each chord with its beats and start second) and pins one in a template. A name already used with a different configuration answers `conflict`. A recorded run with real calls: [`examples/song-accompaniment.md`](examples/song-accompaniment.md).

To try an updated server: merge or check out the change, `docker compose build mcp`, make sure the application runs the same code (`docker compose up -d`), restart the MCP client and ask it to list `get_exercise_type_schema` for `chord_progression` (it must show `alternativeExample`).

Read tools: `list_practices`, `list_library_items`, `list_exercise_types`, `get_exercise_type_schema`, `search_exercises`, `get_exercise` (with variations), `get_effective_config` (time and limit settings an exercise or variation would freeze), `list_categories`, `list_strumming_patterns`, `list_templates`, `get_template`, `list_fretboard_presets`, `preview_fretboard_positions` (the positions a fretboard configuration would ask, before saving it), `get_fretboard_answers` (each question answered: position, outcome, response time), `get_fretboard_stats` (accuracy, times, coverage and difficulties per position).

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
docker compose run --rm mcp npm run test:live   # read-only tests against the running dev API

# The tests that write (and the whole journey, which plays a practice) run against the E2E stack
docker compose --profile e2e up -d --wait e2e-backend
docker compose run --rm --no-deps -e GUITAR_PLANNER_API_URL=http://e2e-backend:3000 -e GUITAR_PLANNER_DISPOSABLE_API=true mcp npm run test:live
```
