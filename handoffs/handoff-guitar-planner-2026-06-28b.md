# Handoff — guitar-planner — 2026-06-28b

## What was done this session

This session focused entirely on infrastructure: Prisma 7 upgrade, Node 24 upgrade, and npm 11 compatibility.

### Prisma 7 upgrade (issue #220, PR #221 — merged)

Upgraded from Prisma 5.22.0 → 7.8.0. Key changes:

- `backend/prisma/schema.prisma` — removed `url = env("DATABASE_URL")` from datasource block (Prisma 7 no longer supports it)
- `backend/prisma.config.ts` (new) — wires `datasource.url` and the `migrations.seed` command
- `backend/src/infrastructure/entrypoints/index.ts` — `PrismaClient({ adapter: new PrismaPg(...) })`
- `backend/prisma/seed.ts` — same adapter pattern
- 11 integration test files — all updated with `PrismaPg` adapter
- `backend/Dockerfile` — added `COPY prisma.config.ts ./` before `RUN npx prisma generate`

**Three follow-up fixes landed directly on `main` after the merge:**

1. `datasource.url` must be a plain string, not a function callback
2. `migrate.adapter` is not a valid `PrismaConfig` key — removed; adapter belongs only in `PrismaClient` constructor
3. `migrations.seed` added to `prisma.config.ts` — Prisma 7 reads seed command from here, not `package.json`

### Node 24 upgrade (issue #222, PR #223 — merged)

- `backend/Dockerfile` and `frontend/Dockerfile`: `node:20-alpine` / `node:22-alpine` → `node:24-alpine`
- `.nvmrc` created at repo root: `24.18.0`
- `engines.node >= 24.0.0` added to both `package.json` files

### npm 11 compatibility fixes (main — 3 commits)

Node 24 ships npm 11, which introduced two new features that produced noisy output:

1. **`allow-scripts` warnings** — npm 11 warns about transitive packages whose install scripts haven't been explicitly approved. Fixed by running `npm approve-scripts --no-allow-scripts-pin <pkg>` inside the containers, which wrote `allowScripts` entries to `package.json`. Key learnings:
   - Approvals live in `package.json` under `"allowScripts"`, not in `.npmrc` or `package-lock.json`
   - `.npmrc allow-scripts[]` is silently ignored when `package.json` has `allowScripts`
   - Version-pinned entries (`"esbuild@0.28.1": true`) don't work when a package has multiple installed versions — use `--no-allow-scripts-pin` to add a name-only entry (`"esbuild": true`)

2. **`--host` duplicated in frontend** — `frontend/Dockerfile` CMD had `--host 0.0.0.0` which was already in `package.json`'s `ng serve` script. Removed from Dockerfile CMD.

3. **Angular NG8102 warning** — `checklist-template-form-page.component.ts:150` used `??` on a type that doesn't include `null | undefined` (no `noUncheckedIndexedAccess`). Changed `??` to `||`.

4. **Frontend `npm audit fix`** — patched piscina 5.1.4→5.2.0, js-yaml, `@angular/build` 22.0.3→22.0.4, `@angular/compiler-cli` 22.0.2→22.0.4.

## Current state

- `main` is clean and up to date
- 211/211 backend tests pass
- Docker stack starts cleanly from scratch (`docker compose up`)
- `npx prisma migrate reset` works (seed runs automatically via `migrations.seed` in `prisma.config.ts`)
- No `allow-scripts` warnings during `npm install`

## Remaining vulnerabilities (intentionally deferred)

| Package                               | Severity          | Fix requires          | Issue |
| ------------------------------------- | ----------------- | --------------------- | ----- |
| `fast-uri` via `fastify@4`            | 6 high            | fastify 4→5 migration | #224  |
| `esbuild` via `vitest@2`/`vite@5`     | 6 moderate        | vitest 2→4            | #225  |
| `@babel/core` via `@angular/build@22` | moderate          | Angular team fix      | none  |
| `js-yaml` via jest                    | low/moderate      | jest major version    | none  |
| `quill` via PrimeNG                   | XSS (HTML export) | PrimeNG update        | none  |

Issues #224 (Fastify 5) and #225 (Vitest 4) are open and ready to implement.

## Open issues to implement next

Priority picks (infrastructure done, ready for features):

- **#224** — Fastify 5 migration (security + deprecation)
- **#225** — Vitest 4 migration (security + latest)
- **#215** — Refactor BulkGenerateDialog to use `app-date-range-weekday-filter` component
- **#145** — Session Load: cross-session fatigue metric and dashboard indicator (ADR-0032)
- **#34** — Scales exercise type
- **#35** — Repertoire exercise type

## Key files to know

| File                                    | Purpose                                                          |
| --------------------------------------- | ---------------------------------------------------------------- |
| `backend/prisma.config.ts`              | Prisma 7 config: datasource URL, migrations path, seed command   |
| `backend/prisma/schema.prisma`          | Schema without `url` in datasource (Prisma 7 style)              |
| `docker-compose.yml`                    | Backend healthcheck + frontend `depends_on: service_healthy`     |
| `backend/Dockerfile`                    | Node 24, copies `prisma.config.ts` before `prisma generate`      |
| `frontend/Dockerfile`                   | Node 24, CMD uses only `--poll 500` (host already in `ng serve`) |
| `backend/package.json` `.allowScripts`  | Approved install scripts for Prisma + esbuild                    |
| `frontend/package.json` `.allowScripts` | Approved install scripts for parcel-watcher, esbuild, lmdb, etc. |

## Suggested skills

- `/spec-ui <name>` — before implementing any new UI page or form
- `/grill-with-docs` — before designing new features (Session Load, Scales, Repertoire)
- `/handoff-arnau` — at the end of each session
