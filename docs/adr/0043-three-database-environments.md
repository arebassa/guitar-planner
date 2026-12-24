# Separate databases for test, development, and real personal use

Backend integration tests (`beforeEach`/`beforeAll` in `src/__tests__/*.ts`) call `deleteMany()`
against whatever `DATABASE_URL` is active, and every test run so far pointed at the same Postgres
database as `docker compose up` — the same database the developer's own real practice data lives
in, since there was no separate "I'm actually using the app" environment either. Running
`docker compose run --rm backend npm test` repeatedly wiped chords, exercises, categories,
progressions, templates, etc. from underneath both ongoing manual QA and the developer's actual
tracked practice sessions.

Decided to give each concern its own database:

- **Test** (`guitar_planner_test`) — same Postgres instance as dev (`db` service in
  `docker-compose.yml`), different database name. `.env.test` carries its `DATABASE_URL`; the
  backend's `npm test` script loads it via Node's native `--env-file` (Node 24, no new
  dependency) before vitest starts. A `pretest` step creates the database if missing and runs
  `prisma migrate deploy` against it, so the schema is always current — integration tests
  silently `it.skip('skipped — no database', ...)` when the Prisma connection fails at import
  time, so a stale/missing test database would otherwise fail open (tests "pass" by not running)
  instead of failing loud.
- **Development** (`guitar_planner`) — unchanged, `docker-compose.yml` / `.env`. Safe to reseed
  or reset while building features; never touched by test runs anymore.
- **Real use** (`guitar_planner_prod`) — the `docker-compose.prod.yml` stack already built this
  (separate Postgres container, separate named volume, production image with no hot reload) but
  it had never actually been used for real day-to-day practice tracking, partly because its
  backend published to host port 3000 — the same port dev uses — so the two stacks couldn't run
  side by side. Backend port changed to 3001 so development and real use can run simultaneously.
  Getting the latest merged code into real use requires an explicit rebuild
  (`docker compose -f docker-compose.prod.yml build`) — accepted trade-off in exchange for a
  real production-shaped deployment (matches what an eventual remote/cloud deploy would look
  like) rather than a second hot-reloading dev instance.

## Considered Options

- **Fully separate Postgres container for test** (rejected): more isolated (independently
  upgradable Postgres version, no shared connection pool with dev), but an extra always-running
  container for a database that only needs to exist transiently during test runs. A second
  database on the existing dev Postgres instance is enough to stop tests from wiping real data,
  which was the actual problem.
- **Personal/"real use" environment as a second hot-reloading dev instance** (rejected in favour
  of using the existing production build): would avoid the manual rebuild step, but means
  "production" is never actually exercised end-to-end, and the repo already has a real prod
  stack sitting unused. Chose to make that stack actually usable instead of building a parallel
  one.

## Guard (issue #565)

Loading `.env.test` in the npm scripts did not protect a test file started directly
(`npx vitest run <file>`): it kept the container's development `DATABASE_URL` and emptied
development tables. A vitest `globalSetup` now refuses to run anything unless the database
in `DATABASE_URL` is named exactly `guitar_planner_test`, whatever the command; running a
pure unit test that way is refused too. `prepare-test-db.mjs` shares the check, and vitest
ignores the stale test copies in `dist/`.
