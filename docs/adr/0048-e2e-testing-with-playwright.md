# End-to-end UI testing with Playwright, as a mandatory part of every issue/bugfix

## Status

Accepted. The choice of running against the development stack was replaced by issue #555 (see
"Own stack and database" below).

## Context

Throughout development, UI changes were verified with disposable Playwright scripts written
ad-hoc in the scratchpad directory — real Chromium, real navigation, real backend — then deleted
once the change was confirmed working. This caught real bugs no unit test could (the guitar_pro
heatmap's inverted string numbering, the sticky footer painting behind AlphaTab's canvas, the
missing `/settings` proxy entry), but the verification itself left no trace: the next session (or
the next regression) has to re-derive and re-run the same manual check from scratch, or skip it
entirely.

This is a different testing layer from what already exists:

- **Backend integration tests** (`backend/src/__tests__/*.ts`) hit a real Postgres
  (`guitar_planner_test`, ADR-0043) but never a real HTTP server or browser.
- **Frontend component tests** (`frontend/src/**/*.spec.ts`, Vitest) run in `jsdom` — a simulated
  DOM in Node, no real browser, no real network calls, services mocked directly in TypeScript.
- **Neither exercises a real browser against a real running app.** That gap is what the ad-hoc
  Playwright scripts were filling, informally, every session.

## Decision

Formalize that gap as a permanent, mandatory test suite:

- **New top-level `e2e/` directory**, sibling to `frontend/` and `backend/` — not nested inside
  `frontend/`, since these tests exercise the full stack (browser → frontend → backend → Postgres),
  not a frontend-only concern. Own `package.json`, `@playwright/test` as the only real dependency,
  `playwright.config.ts` with `baseURL` resolving to the `frontend` service by Docker network name.
- **New `e2e` service in `docker-compose.yml`**, gated behind `profiles: [e2e]` so it never starts
  with a plain `docker compose up`. Own Dockerfile installing Playwright + Chromium only (no
  Firefox/WebKit — this is an internal single-user tool, not a public multi-browser product).
  Keeping this out of the `frontend` image means every normal dev build stays free of ~300MB of
  browser binaries nobody but the E2E run needs.
- **Runs against the existing dev stack** (`docker compose up`, `guitar_planner` dev database) —
  not a dedicated `guitar_planner_test`-backed environment. Dev is explicitly "safe to reseed or
  reset" (ADR-0043); it was never the user's real practice data (that's `guitar_planner_prod`, a
  separate stack). Standing up a second live HTTP+DB environment just for E2E would duplicate
  infrastructure to solve a problem that doesn't exist here.
- **Each test is self-contained**: it creates whatever data it needs via real API calls (a
  template, an exercise, a generated practice) and deletes it again in `afterEach`/`afterAll`, the
  same pattern the ad-hoc scripts already used (e.g. generating a fresh practice from a known
  template rather than depending on specific pre-existing rows). Scenarios that need real binary
  file content impossible to fabricate through the API (a valid Guitar Pro file, for the
  heatmap/note-naming tests) use a small fixture file committed under `e2e/fixtures/`.
- **Runs manually, before opening a PR** — `docker compose run --rm e2e npm test` joins the
  existing pre-PR checklist (backend test+typecheck, frontend test+build) already implicit in this
  project's issue workflow. It is **not** added to the backend's pre-commit hook: a real browser
  loading a real AlphaTab score is far slower than the unit suites, and gating every individual
  commit on it would make normal mid-feature commits painfully slow. A broken E2E test blocks
  opening the PR, not each intermediate commit on the branch.
- **Mandatory per issue/bugfix**: every feature or bugfix that touches UI behavior must add or
  update at least one E2E test covering it, in the same PR. This is a process rule (see
  `CLAUDE.md`), not just an infrastructure choice — the point is that verification work already
  being done manually stops being thrown away.

## Consequences

- The first PR to touch this needs to actually stand up `e2e/` (Dockerfile, `docker-compose.yml`
  service, `playwright.config.ts`) and backfill tests for UI behavior verified ad-hoc so far this
  cycle (guitar_pro heatmap color/label modes, the zoom slider, the sticky execution footer, the
  Chord Changes card layout) — those scripts already proved the behavior once; this makes that
  proof permanent instead of re-deriving it next time something regresses.
- Every future issue's implementation checklist grows one line: write the E2E test alongside the
  feature, not as an afterthought once something breaks.
- `docker compose run --rm e2e npm test` must be added next to the existing backend/frontend
  test+build commands in `CLAUDE.md`'s development workflow section.

## Own stack and database (issue #555)

Running against development left data behind (hundreds of practices and exercises and
thousands of categories), because not everything a test creates can be deleted. That made
development unusable for the user's own content. The suite now has, under the `e2e` profile:

- `e2e-backend`, which creates, migrates and seeds `guitar_planner_e2e` before starting, refuses
  any other database name, and keeps uploads in its own volume;
- `e2e-frontend`, the development server proxying to that backend.

Playwright's global setup refuses other hosts. The database is not reset between runs: tests
still create and delete their own data and must not depend on leftovers; only seed data may be
assumed. It is separate from `guitar_planner_test`, so both suites can run at once. MCP tests
that write are skipped unless the API is declared disposable, and use this stack.
