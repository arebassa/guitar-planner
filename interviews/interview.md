# Interview log — guitar-planner

Each entry documents one iteration (branch / push). Fill in after completing a push.

---

## 2026-12-24 — feature/issue-544-actual-exercise-duration

**What went well**

- Comparing the new stopwatch with the existing countdown showed that the exercise's own pause never froze the countdown.

**What was painful or slow**

- `ng build` crashed inside lmdb while `ng serve` shared `.angular/cache`, hiding a real type error. `docker compose run --rm -v /app/.angular frontend npm run build` avoids it.

**What I'd do differently**

- Look for existing timers and fields before adding new ones.

**Workflow improvements to try next iteration**

- Build with an isolated `.angular` volume while the dev stack is up.

---

### [2026-12-24] — feature/issue-545-pinned-block-variation

**What went well**

- One domain rule (`isPinnableVariation`) shared by create, update and block warnings.

**What was painful or slow**

- `prisma migrate dev` wanted to reset the dev DB because an old migration was edited after being applied; wrote the migration SQL and used `migrate deploy` instead.
- The dev backend kept the old Prisma client after `prisma generate`; it needed a hot reload.

**What I'd do differently**

- Generate the Prisma client before touching the adapters that use the new field.

**Workflow improvements to try next iteration**

- Never edit an applied migration.

---

### [2026-12-24] — feature/issue-546-variation-strumming-pattern

**What went well**

- The existing Variation `payload` avoided a migration; the new E2E passed on its first run.

**What was painful or slow**

- A shell command waited on stdin (`cat` with an empty substitution) and had to be stopped.

**What I'd do differently**

- Check that a glob matches before passing it to another command.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-547-assistant-source

**What went well**

- With the dev DB reset, `prisma migrate dev` created the migration normally.

**What was painful or slow**

- A required entity field meant touching many test fixtures.

**What I'd do differently**

- Share entity fixture builders between tests.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-548-mcp-read-library

**What went well**

- The SDK's in-memory transport made the tool contract tests fast; probing the exact launch command from the host confirmed stdout stays clean.

**What was painful or slow**

- The SDK moved to v2 package names; the docs had to be read before writing code.

**What I'd do differently**

- Nothing significant.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-560-exercise-type-catalog

**What went well**

- Running every published example in the real execution screen; describing the validators surfaced a CAGED bug (manual mode).

**What was painful or slow**

- Components that render nothing before Empezar made the first E2E version fail.

**What I'd do differently**

- Start the E2E from the user's flow, including pressing Empezar.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-549-mcp-create-exercises

**What went well**

- Write tools reused the backend rules; probing them showed two gaps (pattern grid, unknown category) fixed in the backend.

**What was painful or slow**

- Prettier in the container ignores the root .prettierrc unless it is mounted.

**What I'd do differently**

- Mount the config from the first format run.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-550-mcp-template-schedule

**What went well**

- The existing bulk-generate endpoint covered generating and dating in one call.

**What was painful or slow**

- A direct `npx vitest` run in the previous iteration wiped dev strumming patterns.

**What I'd do differently**

- Always run backend tests through `npm test`.

**Workflow improvements to try next iteration**

- None.

---

### [2026-12-24] — feature/issue-551-mcp-results

**What went well**

- The API already served everything: results are a projection in the MCP server, with no backend change.

**What was painful or slow**

- A played Practice cannot be deleted, so the whole-journey test needs a disposable API.
- `criteriaMet: false` on repetition criteria cannot be told apart from an unused counter.

**What I'd do differently**

- Check what the UI records before designing a results contract.

**Workflow improvements to try next iteration**

- Run the real teacher against the finished MVP before adding tools.

### 2026-12-27 — interactive fretboard, deliveries 1 to 7

**What went well**

- One PR per delivery, each with the full suites; the API's preview let the web form and the teacher share one resolution of positions.

**What was painful or slow**

- `crypto.randomUUID` is missing over plain HTTP; only the E2E stack showed it.
- A started Practice cannot be discarded and only one can be active, which breaks E2E cleanup and parallel live tests.
- The pre-commit hook and `.env.test` needed care to work from a second worktree.

**What I'd do differently**

- Try a new browser API over the E2E host before building on it.

**Workflow improvements to try next iteration**

- Keep the dev stack on merged `main` and develop in a worktree, so the teacher can use the app meanwhile.

### 2026-12-27 — fix/mastil-01..04 (teacher's audit of the interactive fretboard)

**What went well**

- A written audit with reproductions and screenshots turned straight into failing tests.

**What was painful or slow**

- A new test file overwrote an existing one of the same name; the unchanged test total gave it away.
- One stats E2E case adds answers on every run, so it only passes against a fresh E2E database.

**What I'd do differently**

- Check a path exists before writing a new file.

**Workflow improvements to try next iteration**

- Make statistics E2E cases ask about their own exercise only, as the new ones do.

### 2026-12-27 — fix/audit-1..5 (teacher's functional audit: #552, #614–#626)

**What went well**

- Whole user journeys in a real browser (start, pause, rest, reload, finish, read history) covered what the unit suites had passed over.
- Running the new layout tests against the old code showed that the first version asserted nothing.

**What was painful or slow**

- The first narrow-screen assertions passed with and without the fix.
- A volume of 0.5 on a 0–100 scale produced a failure that looked like the reported flake and was not.
- The reported slider flake never reproduced; its fix rests on inference.

**What I'd do differently**

- Watch every new test fail before writing the fix, not after.

**Workflow improvements to try next iteration**

- Keep running the full E2E suite on a freshly created database at the tip of a chain of PRs.

### 2026-12-27 — fix/recovery-632-634 (teacher's re-audit of reload recovery)

**What went well**

- The three reports had exact steps; each became a browser test that failed as described.

**What was painful or slow**

- Recovery shipped with only the straight path tested: reload, then go on. Pausing, discarding and reloading on the rating form were not.

**What I'd do differently**

- For state restored after a reload, test a reload in every phase and every button offered afterwards.

**Workflow improvements to try next iteration**

- List the phases of a stateful screen before writing its E2E journeys.

### 2026-12-27 — fix/issue-636-pending-execution

**What went well**

- One helper for "open the execution screen" moved 26 specs to the journey the app really offers.

**What was painful or slow**

- Most E2E specs exercised a screen state the server rejects, so none noticed that nothing could be saved.
- Practised data cannot be deleted, which broke many teardowns at once.

**What I'd do differently**

- Make an E2E that exercises a screen also save its result.

**Workflow improvements to try next iteration**

- Look at the flaky typing in the spiderwalk form spec.

## Iteration template

### [YYYY-MM-DD] — <branch-name or short description>

**What went well**

- **What was painful or slow**

- **What I'd do differently**

- **Workflow improvements to try next iteration**

- ***

## 2026-12-28 — Second functional audit (#636, #638–#651)

Merged in PRs #637 and #652–#657.

- Document-level key listeners were the common cause of #638–#640: none of them knew about rests, a paused session or a rich text editor. They now share `isShortcutBlocked`.
- #645–#647: `start()` can arrive before `ngOnInit` has loaded anything. Every execution component with data to load has to keep the request; the catalog E2E test missed it because it presses "Empezar" by hand, after loading.
- #650: a `computed()` over `form.invalid` or a plain field never recalculates. Same trap as before in other forms; the two that still had it are fixed.
- Lesson for tests: a red run that fails midway can leave quick practices open and break later specs, so teardowns must close what the test opened.

## 2026-12-28 — Re-verification: #639 and #658

- The first fix for #639 covered the confirmed pause only. The screen now pauses before the server answers; the flaky first run the auditor saw was this window.
- #658: "paused" meant "timers stopped". Manual advance has no timer, so each drill now keeps its own flag. The original issue spoke of the session, and I had noted the exercise-pause case without fixing it: same expectation, should have been fixed together.

## 2026-12-31 — Song accompaniment in chord progressions (ADR-0085)

**What went well**

- Delivering domain/API/MCP first meant the web could rely on the API's validation and frozen copies.
- One `PulseClock` for chord, bar and stroke made the controlled-clock tests straightforward.

**What was painful or slow**

- E2E found what unit tests did not: beats typed in `p-inputnumber` were lost, and the chord autocomplete sometimes never opened its list (one in two runs). It is now a filtered `p-select`.
- A green run of a new E2E test was not enough; the flakiness only showed on the full suite and with `--repeat-each`.

**What I'd do differently**

- Repeat every new E2E test several times before calling it done.

**Open**

- The metronome widget keeps its own audio clock, so after a pause its click can be a fraction of a pulse away from the progression.
