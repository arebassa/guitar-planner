# Handoff — Guitar Planner — 2026-06-20

## Session summary

Implemented issues #3 (Category management) and #4 (Exercise library — general type) using TDD. All backend tests pass (38 tests). Frontend compiles and serves at http://localhost:4200.

## Completed this session

| Issue | Title | Commit |
|-------|-------|--------|
| #3 | Category management | `51e345b` |
| #4 | Exercise library — general type | `66144c1` |

Both issues are closed on GitHub.

## Current state

### Infrastructure
- `docker compose up` starts everything (backend :3000, frontend :4200, postgres :5432)
- Hot reload active on both backend and frontend
- All commands run inside Docker — nothing on the host

### Backend (38 tests, all passing)
Run with: `docker compose exec backend npx vitest run`

**Test files:**
- `src/__tests__/cycle-detection.test.ts` — 5 unit tests
- `src/__tests__/create-category.test.ts` — 4 unit tests
- `src/__tests__/create-exercise.test.ts` — 4 unit tests
- `src/__tests__/archive-exercise.test.ts` — 3 unit tests
- `src/__tests__/health.test.ts` — 1 test
- `src/__tests__/catalog.routes.test.ts` — 2 tests
- `src/__tests__/catalog.adapter.test.ts` — 3 tests
- `src/__tests__/category.routes.test.ts` — 7 integration tests
- `src/__tests__/exercise.routes.test.ts` — 9 integration tests

**Important:** `vitest.config.ts` has `fileParallelism: false` — integration tests share a real DB and were stepping on each other without this.

**Live endpoints:**
- `GET /health`
- `GET /catalogs/:name`
- `POST/GET/PATCH /categories`, `POST /categories/:id/archive`
- `POST/GET/PATCH /exercises`, `GET /exercises/:id`, `POST /exercises/:id/archive`, `POST /exercises/:id/duplicate`

### Database
Migrations applied:
- `20260619205331_init` — initial schema (all 17 models)
- `20260619210738_add_category_archived` — `archived` boolean on Category
- `20260619211727_exercise_refactor` — `ExerciseCategory` join table + `favorite`, `archived`, `temporaryBlockUntil`, `minDurationMinutes`, `maxDurationMinutes` on Exercise

Schema: `backend/prisma/schema.prisma`

### Frontend (Angular 22, compiles clean)
- Navigation: "Categorías" / "Ejercicios" buttons in `app.component.ts`
- **Categories**: tree display, create form, archive action
- **Exercises**: list with filters (archived, favorites, by category), create form, detail view, archive, duplicate
- Proxy: `/catalogs`, `/categories`, `/exercises` → `http://backend:3000`

## Key patterns established (follow these)

### Adding a new entity (e.g., Variation for issue #5)

1. **Schema**: Edit `backend/prisma/schema.prisma`, run `docker compose exec backend npx prisma migrate dev --name <name>`
2. **Domain entity**: `backend/src/domain/model/<entity>.entity.ts` — plain interface + `validate<Entity>()` function
3. **Port**: `backend/src/domain/ports/<entity>.repository.ts` — typed data interfaces + `<Entity>Repository` interface
4. **Use cases**: `backend/src/application/usecases/<VerbEntity>.ts` — one file per use case
5. **Adapter**: `backend/src/infrastructure/adapters/<entity>/database-<entity>.adapter.ts`
6. **Routes**: `backend/src/infrastructure/entrypoints/routes/<entity>.routes.ts` + `register<Entity>Routes(app, useCases)`
7. **Wire**: Add to `backend/src/infrastructure/entrypoints/index.ts`
8. **Tests**: Unit tests for domain rules, integration test driving routes with real DB

### Test structure for integration tests
```typescript
let prisma: PrismaClient | null = null
try { prisma = new PrismaClient(); await prisma.$connect() } catch { prisma = null }

describe('...', () => {
  if (!prisma) { it.skip('skipped — no database', () => {}); return }
  beforeAll(async () => { /* deleteMany in dependency order */ })
  afterAll(async () => { /* deleteMany + $disconnect */ })
})
```

### Frontend pattern (new page)
1. `frontend/src/app/domain/<entity>.ts` — TypeScript interfaces mirroring backend
2. `frontend/src/app/application/<entity>.service.ts` — `@Injectable`, calls HTTP
3. `frontend/src/app/infrastructure/<entities>/` — page, list, form, detail components
4. Add proxy entry in `frontend/proxy.conf.json`
5. Add i18n keys in `frontend/src/assets/i18n/es.json`
6. Import page component in `app.component.ts`

## Next issues (in order)

Issues #5 and #6 are the natural next steps. Both are unblocked.

### Issue #5 — Variation management
Routes nested under `/exercises/:id/variations`. Key rules:
- User-created variations start as `accepted`; `proposed` is system-only (issue #13)
- `PATCH /exercises/:id/variations/:varId/archive` blocked if pending practice contains variation
- Difficulty/BPM inheritance: if variation has no own value, resolve from parent exercise **in the use case** (not DB)
- Angular: inline panel within exercise detail view

### Issue #6 — Repertoire exercise type
Extends the existing `CreateExercise` / exercise routes. Key details:
- `POST /exercises` with `type: "repertoire"` — repertoire-specific fields already exist in schema (`title`, `artistComposer`, `section`, `repertoireStatusKey`, `currentBpm`, `targetBpm`)
- `repertoireStatusKey` must be a valid value from the `repertoire_status` catalog
- Angular form: show/hide repertoire section based on selected type

## Suggested skills

At the start of the next session, invoke:
- `/tdd` — to continue implementing issues with TDD discipline

Refer to `docs/adr/` for architectural decisions and `CLAUDE.md` for dev workflow.
