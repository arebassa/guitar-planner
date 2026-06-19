# Handoff — guitar-planner (2026-06-19)

## Project location

```
/Users/arnau/guitarplanner/guitar-planner/
```

Git repo, 2 commits:
- `c9c6447` — initial scaffold
- `da7546c` — domain glossary, architectural decisions, and spec review

---

## What happened this session

Two skills were run end-to-end:

### 1. `/scaffold`
Created the full project structure at `/Users/arnau/guitarplanner/guitar-planner/`:
- Angular frontend (`frontend/`) + Node/TypeScript backend (`backend/`) monorepo
- Hexagonal (Ports & Adapters) architecture on both sides
- Docker, docker-compose (with PostgreSQL), .gitignore, CLAUDE.md, README.md
- `handoffs/`, `interviews/interview.md`, `docs/adr/`

See `CLAUDE.md` for architecture conventions.

### 2. `/grill-with-docs`
A 30-question requirements interview was conducted against the functional spec at:

```
docs/guitar_practice_management_application.md
```

All decisions were captured in:
- `CONTEXT.md` — 29-term domain glossary in English
- `docs/adr/0001` → `docs/adr/0014` — 14 Architecture Decision Records

---

## Key decisions (summary — read the ADRs for detail)

| ADR | Decision |
|-----|----------|
| 0001 | Single-user, no auth. English everywhere in code (including enum values). |
| 0002 | PostgreSQL as primary storage. Stats never stored — always recalculated. |
| 0003 | REST API between Angular frontend and Node backend. |
| 0004 | Functional snapshot on practice generation (deliberate denormalization). |
| 0005 | Prisma as ORM. |
| 0006 | Selection Algorithm behind `ExerciseScoringPort`. All weights in `ScoringConfig` — no magic numbers. |
| 0007 | Angular Signals for frontend state (no NgRx). |
| 0008 | Fastify as HTTP framework. |
| 0009 | Mastery Calculator behind `MasteryCalculatorPort`. Same pattern as 0006. |
| 0010 | NGX Translate for i18n. Full enum value mapping (Spanish spec → English code) documented in this ADR. |
| 0011 | JSON import/export schema versioning via sequential migration chain. |
| 0012 | Import backup retention: configurable count, default 5. |
| 0013 | Tip Selector behind `TipSelectorPort`. Same pattern as 0006/0009. |
| 0014 | Two enum patterns: **Structural types** (TypeScript const objects, one file per concept) vs **Catalog values** (`CatalogPort` backed by DB table, extensible without code changes). `RepertoireStatus` and `InclusionReason` are catalogs; all others are structural. |

---

## Spec clarifications not in the original document

These were resolved during the interview and are captured in `CONTEXT.md`:

- `proposed` Variation state is **exclusive** to system-generated Suggested Progressions. User-created variations start as `accepted`.
- Regenerating a practice creates a **parallel** practice in the stack (linked via `regeneratedFromId`); the original is not deleted.
- UI **blocks** starting a new Practice if one is already active (`in_progress` or `paused`). No auto-pause.
- `inheritSubcategories` flag on Block — defaults to `true`; configurable per block.
- `bpmProgressionStep` is per-Exercise with a global default in `UserSettings`.
- `duracion_fija = true` means the algorithm must allocate exactly `duracion_objetivo_minutos` for that exercise — no adjustment.
- Dashboard contents: weekly goal progress, active practice shortcut, pending practice stack (with 14-day staleness warning), tip of the day, quick optimal practice button.
- Weak Point threshold: avg rating ≤ 2 OR criteria met % < 50%, over last N executions (N in `ScoringConfig`, default 5).
- Maintenance auto-detection: Mastery Level ≥ 0.85.
- `UserLevel` (beginner / intermediate / advanced) is fixed and manually editable by the user. No dynamic progression.

---

## What is NOT done yet

- No implementation has started. The project is documentation and scaffold only.
- The user explicitly deferred MVP scoping to a future session.
- Pending technical-functional design decisions from spec section 9 are now resolved in the ADRs, except: detailed logic for tip weighted random (formula defined, implementation pending) and migration strategy between JSON schema versions (strategy defined in ADR-0011, no migrators written yet).
- No Prisma schema written.
- No Angular components or services written.
- No Fastify routes written.
- No NGX Translate setup.

---

## Development environment

**Everything runs in Docker. Nothing is installed or run on the host** (ADR-0015).

```bash
cp .env.example .env
docker compose build
docker compose up          # starts backend (hot reload), frontend (ng serve), PostgreSQL
```

All commands (tests, migrations, package installs) go through `docker compose exec` or `docker compose run --rm`. See `README.md` for the full command reference.

## Suggested next steps

When the user is ready to start implementing, they will likely want to:

1. **Define the MVP scope** — the spec is very large; the user said they'll decide this in a future session. 21 issues are already created at https://github.com/arebassa/guitar-planner/issues
2. **Start with issue #1** (Project infrastructure setup) — Prisma schema, Fastify health endpoint, Angular skeleton, NGX Translate. All inside Docker.
3. **Run migrations** via `docker compose exec backend npx prisma migrate dev --name init`.
4. **Implement the first use case** (`CreateExercise`, issue #4) following the hexagonal structure.

---

## Suggested skills

- `/tdd` — for implementing use cases with red-green-refactor discipline
- `/to-prd` — if the user wants to turn the spec + decisions into a formal PRD
- `/to-issues` — to break the spec into independently-grabbable implementation tickets
- `/code-review` — once implementation starts, to review PRs against the architecture decisions
- `/grill-with-docs` — can be re-invoked from inside the project directory to continue refining domain language as implementation reveals new questions

---

## How to resume

```bash
cd /Users/arnau/guitarplanner/guitar-planner
# Read the docs first:
cat CLAUDE.md
cat CONTEXT.md
ls docs/adr/
```

The `CLAUDE.md` at the project root has a summary of all key conventions. The ADRs are the authoritative source for architectural decisions. The `CONTEXT.md` is the authoritative source for domain terminology.
