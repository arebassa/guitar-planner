# guitar-planner

Helps create an exercise library, build practice routines, and track completed practice sessions.

## Project

- **Type**: Web app
- **Stack**: Angular (frontend) + Node/TypeScript (backend) — monorepo

## Architecture — Hexagonal (Ports & Adapters)

### Backend (`backend/`)

```
src/
├── domain/
│   ├── model/       # Entities, Value Objects, Aggregates (Exercise, Routine, Session)
│   ├── ports/       # Input ports (use case interfaces) and output ports (repo/service interfaces)
│   └── services/    # Stateless domain services
├── application/
│   └── usecases/    # One use case per file; no infrastructure imports allowed here
└── infrastructure/
    ├── adapters/    # Driven adapters: repos, external APIs, queues
    └── entrypoints/ # Driving adapters: HTTP controllers, Express/Fastify entry point
```

### Frontend (`frontend/`)

```
src/app/
├── domain/          # Domain models and interfaces mirrored from backend contracts
├── application/     # Use case facades and Angular services orchestrating HTTP calls
└── infrastructure/  # HTTP adapters and Angular-specific services
```

**Dependency rule**: domain ← application ← infrastructure. Never import infrastructure from domain or application.

## Design principles

- **SRP** — one reason to change per class/module
- **OCP** — extend via new implementations of ports, not by modifying existing code
- **LSP** — adapters are substitutable for their port interfaces
- **ISP** — define narrow, focused port interfaces; avoid fat interfaces
- **DIP** — application and domain depend on abstractions (ports), not on concrete adapters

## Conventions

- Use cases live in `backend/src/application/usecases/`, named as verbs: `CreateExercise`, `BuildRoutine`, `TrackSession`
- Entities own their invariants; they validate themselves in the constructor
- Repositories are output ports defined in `backend/src/domain/ports/`; implemented in `backend/src/infrastructure/adapters/`
- No business logic in entrypoints or adapters — they translate and delegate
- Angular components belong to `infrastructure/`; they call `application/` services, never domain directly

## Development workflow

**Everything runs inside Docker containers. Do not install Node.js, npm, or PostgreSQL on the host.**

Separate databases for separate concerns — never mix them (see ADR-0043):

- **Development** (`guitar_planner`, via `docker-compose.yml`) — for building features. Safe to reseed or reset.
- **Test** (`guitar_planner_test`, same Postgres instance as dev, different database) — used exclusively by the backend's automated test suite, which wipes tables between runs (`deleteMany()` in `beforeEach`/`beforeAll`). Provisioned automatically — never touches dev data. vitest refuses to run against any other database, so run a single file with `npm test -- <filter>` (ADR-0043).
- **E2E** (`guitar_planner_e2e`, same Postgres instance, own backend, frontend and uploads volume) — used only by the Playwright suite and the MCP tests that write. Created, migrated and seeded when the `e2e-backend` service starts (ADR-0048).
- **Real use** (`guitar_planner_prod`, via `docker-compose.prod.yml`) — the actual practice-tracking data. A real production build (no hot reload); rebuild it to pick up merged changes.

```bash
# Start the development stack (hot reload active on both backend and frontend)
docker compose up

# Run tests (auto-provisions guitar_planner_test and applies migrations first — see backend/scripts/prepare-test-db.mjs)
docker compose run --rm backend npm test
docker compose run --rm frontend npm test

# MCP server (mcp/, ADR-0078) — setup for ChatGPT Desktop and Codex in mcp/README.md
docker compose build mcp
docker compose run --rm --no-deps mcp npm run typecheck
docker compose run --rm --no-deps mcp npm test
docker compose run --rm mcp npm run test:live   # read-only tests against dev; needs `docker compose up`

# Run E2E tests (real Chromium against their own backend, frontend and database;
# the command starts that stack, the dev one is not needed — ADR-0048)
docker compose run --rm e2e npm test
# The E2E stack keeps running afterwards. Recreate it after a new migration or dependency:
docker compose --profile e2e rm -sf e2e-backend e2e-frontend

# MCP live tests that write content, against the E2E stack
docker compose --profile e2e up -d --wait e2e-backend
docker compose run --rm --no-deps -e GUITAR_PLANNER_API_URL=http://e2e-backend:3000 \
  -e GUITAR_PLANNER_DISPOSABLE_API=true mcp npm run test:live

# Run a Prisma migration against the DEV database (always inside the container)
docker compose exec backend npx prisma migrate dev --name <migration-name>

# Seed Initial Content (modest, curated — same command used against Real Use, see below)
docker compose exec backend npx prisma db seed

# Add Dev Fixtures on top — bulk volume (400 strumming patterns, a month of
# calendar-filling practices) for validating pagination/listing/calendar
# features. Dev-only: not wired into `prisma db seed`, so it can't run
# against Real Use. Run Initial Content first if the DB is fresh (ADR-0065).
docker compose exec backend npm run seed:dev-fixtures

# Install a dependency
docker compose exec backend npm install <package>
docker compose exec frontend npm install <package>

# Open a shell in a container
docker compose exec backend sh

# Build and run your real-use instance (rebuild after pulling new merged code)
# Runs on host port 3001, alongside the dev stack on 3000 — see .env.production
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml --profile maintenance run --rm migrate
docker compose -f docker-compose.prod.yml --profile maintenance run --rm seed  # first run only
```

The `backend/` and `frontend/` directories are mounted as volumes — code changes on the host are immediately reflected inside the containers without rebuilding. This does **not** apply to the real-use stack, which runs a compiled production image — rebuild it explicitly to deploy new code.

## E2E testing (Playwright)

`e2e/` (top-level, sibling to `backend/`/`frontend/`) holds real-browser tests that exercise the
full stack — a layer neither the backend's Postgres-only integration tests nor the frontend's
`jsdom`-based component tests cover. See ADR-0048.

- Runs against its own stack (`e2e-backend`, `e2e-frontend`, `guitar_planner_e2e` database),
  never the development or real-use one; Playwright refuses any other host.
- Each test creates whatever data it needs via real API calls and deletes it again in
  `afterEach`/`afterAll` — never depends on specific pre-existing rows. Tests needing real binary
  file content impossible to fabricate via API (e.g. a valid Guitar Pro file) use a small fixture
  committed under `e2e/fixtures/`.
- Chromium only, headless, parallel workers — this is an internal single-user tool, not a
  multi-browser product; keep the suite fast.
- The `e2e` Docker service is gated behind `profiles: [e2e]` — it never starts with a plain
  `docker compose up`, and Playwright's browser binaries never bloat the normal `frontend` image.
- **Run `docker compose run --rm e2e npm test` before opening a PR** — a broken E2E test blocks
  the PR, same as a broken unit test. Not wired into the backend's pre-commit hook (a real browser
  loading a real page is much slower than the unit suites — that would make every commit painfully
  slow, not just the pre-PR check).
- **Every issue and bugfix that touches UI behavior must add or update at least one E2E test
  covering it, in the same PR.** Ad-hoc Playwright verification during development should be
  written directly as a permanent test in `e2e/`, not thrown away once the manual check passes.

## Issue workflow

Every issue is implemented on its own feature branch and merged via PR. Never commit implementation work directly to `main`.

```bash
# 1. Create branch before touching any code
git checkout -b feature/issue-N-short-description

# 2. Implement, commit on the branch (pre-commit hooks run normally).
#    UI-touching work adds/updates an E2E test in e2e/ alongside the change.

# 3. Before opening the PR: backend test+typecheck, frontend test+build, and E2E all green
docker compose run --rm backend npm run typecheck
docker compose run --rm backend npm test
docker compose run --rm frontend npm run build
docker compose run --rm frontend npm test
docker compose run --rm e2e npm test
# If mcp/ or the API it reads changed:
docker compose run --rm --no-deps mcp npm run typecheck
docker compose run --rm --no-deps mcp npm test
docker compose run --rm mcp npm run test:live   # and the writing ones, see "Development workflow"

# 4. Push and open PR
git push -u origin feature/issue-N-short-description
gh pr create --title "..." --body "..."

# 5. Merge and delete branch
gh pr merge <number> --merge --delete-branch

# 6. Close the issue referencing the merge commit
gh issue close N --comment "..."
```

## UI conventions

Before writing any Angular component, template, or style:

1. Read `DESIGN.md` — authoritative reference for PrimeNG components, tokens, layout patterns, and UX rules.
2. If a `specs/ui/[name].spec.md` exists for the page or component being implemented, read it and follow it exactly. The spec defines every component, prop, binding, CSS class, i18n key, and validation item. **Do not invent anything not in the spec.**

Specs live in `specs/ui/`. The template is `specs/ui/_template-page-form.spec.md`.

## Closing rule after every /grill-with-docs session

At the end of every `/grill-with-docs` session, **before the session closes**, enumerate every new page, form, list, dialog, execution component, and editor that was designed and show the user which ones still lack a `specs/ui/` file. Use this exact format:

```
## Specs pendientes

Las siguientes páginas se diseñaron en esta sesión pero no tienen spec de UI todavía:
- [ ] library-fretboard-drills-page
- [ ] fretboard-notes-exercise-form
- [ ] fretboard-notes-execution
...

Ejecuta `/spec-ui <nombre>` por cada una antes de empezar la implementación.
Sin spec, el agente de implementación inventará detalles de UI que contradirán las decisiones tomadas aquí.
```

Do not skip this step. A session that ends without this checklist is incomplete.

## Handoffs and retrospectives

- Handoffs are saved in `handoffs/` — read the latest one at the start of each session.
- After each iteration, write your retrospective in `interviews/interview.md`.

## Key decisions

See `docs/adr/` for all recorded decisions. Summary of the most impactful ones:

- **Single-user, no auth.** No ownership columns or auth middleware. (ADR-0001)
- **English in all code.** Class names, fields, routes, DB columns — all English. (ADR-0001)
- **PostgreSQL + Prisma.** Primary storage. Stats are never stored — always recalculated. (ADR-0002, ADR-0005)
- **REST API.** Angular ↔ Node communication via REST. (ADR-0003)
- **Functional snapshot on generation.** PlannedExercise rows carry snapshot fields to freeze practice state at generation time. (ADR-0004)
- **Algorithms behind ports.** Any formula expected to evolve (Selection Algorithm, Mastery Calculator, Tip Selector) is an output port in `domain/ports/` with a concrete adapter in `infrastructure/adapters/`. No magic numbers — all parameters in a typed config object injected into the adapter. Active implementation selected at wiring time. (ADR-0006, ADR-0009, ADR-0013)
- **Two enum patterns.** Structural types (state machines, algorithm inputs) → TypeScript const objects in `domain/model/`, one file per concept, TypeScript exhaustive checking guides all updates. Catalog values (pure labels with no domain branching logic) → `CatalogPort` backed by a DB table, new values added as DB records with zero code changes. See ADR-0014.
- **Fastify** as HTTP framework. (ADR-0008)
- **Angular Signals** for frontend state. (ADR-0007)
- **Docker-only development.** Nothing installed or run on the host. All commands via `docker compose`. (ADR-0015)
- **Typed exercises via plugin registry.** Each Exercise has a mandatory type (`free`, `strumming`, `scales`, `chord_progression`, `chord_changes`, `repertoire`). Types register as plugins in `ExerciseTypeRegistry` — new types require no changes to existing code. (ADR-0017)
- **Versioned JSONB payload.** Type-specific exercise and variation data stored in `payload JSONB` with a mandatory `version` field for schema evolution. Attachments (uploaded files) in a separate `exercise_attachments` table. (ADR-0018)
- **Exercise rendering as port.** `ExerciseRendererPort` with screen and PDF adapters — same content, different targets. Each type plugin provides its own renderers. (ADR-0019)
- **Repertoire is an ExerciseType.** No longer a domain subtype — unified into the plugin system. (ADR-0020)
- **Exercise file attachments.** `exercise_attachments` table; files on disk via `FileStoragePort` + `DiskFileStorageAdapter` (Docker volume `uploads_data`); served at `/uploads/*`. In the **create form**, files are staged client-side (blob URL previews) and uploaded after the exercise record is created. In the **edit form / detail view**, uploads are immediate. Allowed: jpeg/png/gif/webp/svg/pdf, max 10 MB. (ADR-0021)
- **Structured success criterion.** The `successCriteria` field on Exercise is a versioned JSONB with four types: `free` (rich text, default), `bpm_target`, `repetitions`, `consecutive_repetitions`. Types are plugins in `SuccessCriterionTypeRegistry`. The `free` type is always the default — the field is never null. In the execution screen, structured types render interactive widgets (counter with +/−/reset); `free` renders static HTML. Counter state is ephemeral (not persisted). (ADR-0022)
- **Library entities with payload references.** Musical building blocks (`StrummingPattern`, `ChordProgression`, `Chord`) are first-class entities with their own CRUD pages under `/library/*`. Exercise types that use them store a reference ID in their `payload` JSONB — not the data itself. `free` and `repertoire` are unchanged. `chord_changes` uses a hybrid: keeps its chord list as source of truth and optionally stores `chordProgressionId` for traceability. Library items can be created inline from exercise forms. (ADR-0023)
- **ChordFingering as structured data.** A ChordFingering stores fret positions as `fingeringData JSONB` (string states open/muted/fret, optional barre, `startFret`) with a required `label`. Rendered as SVG via `svguitar` through a rendering adapter — no image file stored. Created via an interactive fret grid editor. Common fingerings pre-populated from `@tombatossals/chords-db`. Finger numbers (1–4) not captured in V1. (ADR-0024)
- **Midnight Cyan design system.** Dark-only UI (`#0F172A` background, `#22D3EE` primary cyan, Montserrat typography). Supersedes Warm Acoustic aesthetic (ADR-0016). No light mode toggle. (ADR-0025)
- **`scales` ExerciseType implemented via Scale library entity.** `Scale` (root + scaleType fixed enum) lives at `/library/scales` with `ScaleFingering[]` entries. ScaleFingering uses a custom model (multiple fret positions per string) distinct from ChordFingering. Payload: `{ scaleId, scaleFingerId?, displayMode, direction }`. displayMode stored per Exercise (not global); togglable during execution. No inline Scale creation from exercise form. (ADR-0034)
- **`fretboard_notes` ExerciseType.** Note identification on the fretboard. Configurable: fret window (fretFrom/fretTo 0–22), strings (1–6), allowed note pool (subset of chromatic sharps), timer mode (countdown/metronome/free), answer presentation (pool only / all chromatic / N-choice), wrong-answer behavior (auto-advance / manual / block). No generationMode — always randomised at execution time. Success criterion auto-evaluated by the execution component. Standard EADGBE tuning V1. (ADR-0033)
- **Physical intensity separate from difficulty.** `physicalIntensity: Int` (0–5) on Exercise captures muscular/tendon load, orthogonal to `difficulty` (technical demand). 0 = zero load (ear training, theory), 5 = maximum. Default 3. Used by the Selection Algorithm to cap cumulative load per session and order exercises within a generated Practice. Not overridable at Variation level. (ADR-0030)
- **Warmup as a flag, not a type.** `isWarmup: boolean` on Exercise marks it as session-opening material. Warmup exercises are promoted to the front of a generated Practice (before intensity ordering), but selection still goes through the normal Block system. Same exercise can serve as warmup or main content depending on the session. (ADR-0031)
- **Session Load derived from Execution history.** Cross-session physical fatigue is a calculated metric (no new table) — sum of `physicalIntensity` weights from recent Executions, decayed by days elapsed, over a configurable window (default 7 days). High load increases the penalty for selecting further high-intensity exercises. Shown as low/moderate/high indicator on dashboard. (ADR-0032)
- **E2E testing with Playwright, mandatory per UI change.** `e2e/` (top-level) runs real-browser tests against its own stack and database (`guitar_planner_e2e`), never development data. Self-contained tests create/delete their own data via API. Chromium-only, headless, run manually before opening a PR — not on every commit. Every issue/bugfix touching UI must add or update an E2E test in the same PR. (ADR-0048)
