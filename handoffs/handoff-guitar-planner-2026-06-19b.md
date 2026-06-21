# Handoff — guitar-planner (2026-06-19, session 2)

## Project location

```
/Users/arnau/guitarplanner/guitar-planner/
```

Git branch: `main`, ahead of origin by 1 commit (not yet pushed).

---

## What happened this session

### Issue #1 — Project infrastructure setup ✅ DONE

Commit `a4d10d9`, GH issue #1 closed.

Everything in `docs/adr/` and `CONTEXT.md` remains the authoritative source for decisions. Here is what was built:

- **Fastify server** (`backend/src/infrastructure/entrypoints/app.ts`) — `createApp()` factory; testable via `inject()` without starting a real server.
- **Entrypoint** (`backend/src/infrastructure/entrypoints/index.ts`) — instantiates `PrismaClient`, calls `createApp()`, calls `listen()`.
- **Integration test** (`backend/src/__tests__/health.test.ts`) — `GET /health` → 200 `{ status: "ok" }`. Passes via `docker compose run --rm --no-deps backend npm test`. Test runner: Vitest 2 (configured in `backend/vitest.config.ts`).
- **Prisma schema** (`backend/prisma/schema.prisma`) — all 17 domain models: `UserSettings`, `Category`, `Exercise` (with repertoire STI fields), `Variation`, `SuccessCriterion`, `ProgressionRule`, `PracticeTemplate`, `Block`, `Practice`, `PlannedExercise` (with functional snapshot fields per ADR-0004), `Execution`, `PracticeTimeEvent`, `SuggestedProgression`, `Tip`, `CatalogValue`, `ImportOperation`, `ImportError`. Schema validates: `prisma validate ✓`.
- **Structural enum types** — 16 files in `backend/src/domain/model/` (ADR-0014). Barrel at `backend/src/domain/model/index.ts`. Convention: `CONST_NAME` object + `TypeName` type per file.
- **Angular 17 skeleton** — `app.component.ts`, `app.config.ts`, `main.ts`, `src/assets/i18n/es.json` with NGX Translate wired.
- **Docker dev workflow** — backend and frontend each have their own `Dockerfile` with a `dev` target. `docker-compose.yml` uses named volumes for `node_modules`, `service_healthy` on db, volume mounts for hot reload. Backend image runs `prisma generate` at build time.

### Angular upgrade to v22 — IN PROGRESS, NOT COMMITTED

The following files have been modified locally but **not yet committed**:

| File                     | Change                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/package.json`  | Angular 22, `@angular/build@^22.0.0` replaces `@angular-devkit/build-angular`, TS `^6.0.0`, `@ngx-translate/{core,http-loader}@^18.0.0`, `zone.js@^0.15.0` |
| `frontend/angular.json`  | Builders changed from `@angular-devkit/build-angular:*` to `@angular/build:*`                                                                              |
| `frontend/tsconfig.json` | Added `"baseUrl": "./"` (was missing, causing Vitest warnings)                                                                                             |
| `frontend/Dockerfile`    | Changed from `node:20-alpine` to `node:22-alpine` (Angular 22 requires Node `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0`)                                        |

**What remains before committing the upgrade:**

1. Rebuild the Docker image with Node 22:
   ```bash
   docker compose build frontend
   ```
2. Verify the Angular dev server starts without errors:
   ```bash
   docker compose up frontend
   # check http://localhost:4200 loads
   ```
3. If there are Angular template or import errors, fix them (the `app.component.ts` uses `TranslateModule` which may need import adjustments for ngx-translate 18).
4. Commit:
   ```bash
   git add frontend/
   git commit -m "chore: upgrade Angular to v22"
   ```

---

## Current file map (key paths)

```
backend/
  Dockerfile              # dev + builder targets; prisma generate in dev
  package.json            # fastify, @prisma/client, vitest
  vitest.config.ts        # vitest + path alias config
  prisma/schema.prisma    # all domain models
  src/
    __tests__/health.test.ts
    domain/model/         # 16 structural enum files + index.ts
    infrastructure/entrypoints/
      app.ts              # createApp() factory
      index.ts            # entry point

frontend/
  Dockerfile              # dev target uses node:22-alpine (not yet built)
  package.json            # Angular 22 (uncommitted changes)
  angular.json            # @angular/build builders (uncommitted changes)
  tsconfig.json           # baseUrl added (uncommitted changes)
  src/
    main.ts               # bootstrapApplication + appConfig
    app/
      app.component.ts    # standalone, TranslateModule
      app.config.ts       # NGX Translate + HttpClient providers
    assets/i18n/es.json   # {"app":{"title":"Guitar Planner"}}
    styles.css

.env                      # DATABASE_URL (gitignored)
docker-compose.yml        # backend + frontend + db; named volumes
```

---

## What is NOT done yet

- Angular upgrade not committed or verified (see above).
- No Prisma migration has been run — schema exists but no tables in DB yet.
- No DB seed yet (catalog values for issue #2).
- `GET /health` is the only route — no business logic implemented.
- Frontend has no routes or components beyond the root `AppComponent`.
- No Angular tests written.

---

## Next steps

After finishing the Angular upgrade:

1. **Issue #2 — Catalog system** (first unblocked implementation issue)
   - `catalog_values` table seeded with `RepertoireStatus` and `InclusionReason` initial values
   - `CatalogPort` output port in `backend/src/domain/ports/`
   - `DatabaseCatalogAdapter` in `backend/src/infrastructure/adapters/catalog/`
   - `GET /catalogs/:name` endpoint
   - Angular `CatalogService` in `frontend/src/app/application/`
   - NGX Translate keys for all catalog values in `es.json`
   - Tests per issue #2 acceptance criteria

2. Run first migration inside the container before implementing issue #2:
   ```bash
   docker compose up -d db
   docker compose run --rm backend npx prisma migrate dev --name init
   ```

---

## Key commands

```bash
# Start everything
docker compose up

# Run backend tests
docker compose run --rm --no-deps backend npm test

# Run a migration
docker compose exec backend npx prisma migrate dev --name <name>

# Open a shell
docker compose exec backend sh
docker compose exec frontend sh
```

---

## Suggested skills

- `/tdd` — for implementing issue #2 (Catalog system) with red-green-refactor
- `/code-review` — once issue #2 is implemented, to review against ADR-0006/0014
- `/handoff-arnau` — at the end of each session
