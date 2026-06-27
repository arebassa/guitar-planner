# Guitar Planner — Handoff 2026-06-27

## Project location

`/Users/arnau/guitarplanner/guitar-planner` — Angular 22 frontend + Node/TypeScript backend, monorepo, Docker-only dev.

## What happened in this session

### 1. UI specs backfill (commit `a94a608`)

All pending UI specs from previous design sessions were generated and committed:

| Spec file                                            | What it covers                                           |
| ---------------------------------------------------- | -------------------------------------------------------- |
| `specs/ui/library-fretboard-drills-page.spec.md`     | List + filter by timer mode                              |
| `specs/ui/library-fretboard-drill-form-page.spec.md` | Full config form (frets, strings, notes, timer, answers) |
| `specs/ui/fretboard-notes-exercise-form.spec.md`     | FretboardDrill picker + inline create                    |
| `specs/ui/fretboard-notes-execution.spec.md`         | Quiz loop, auto-evaluated criterion, summary             |
| `specs/ui/scales-exercise-form.spec.md`              | Scale picker + displayMode + direction                   |
| `specs/ui/scales-execution.spec.md`                  | SVG diagram, displayMode toggle, manual rating           |
| `specs/ui/library-books-page.spec.md`                | Sidebar category filter, book list                       |
| `specs/ui/library-book-form-page.spec.md`            | Full form including categories TreeSelect                |
| `specs/ui/exercise-form-base-fields.spec.md`         | Added physicalIntensity + isWarmup fields                |

### 2. Seed data enrichment (commit `0d1cc03`)

Added to `backend/prisma/seed.ts`:

- **Scale library**: C Mayor (pos. 1 open) + La Pentatónica menor (pos. 1 trastes 5-8), each with a `ScaleFingering`
- **Exercises (fresh install only)**: 2 `chord_changes`, 2 `chord_progression`, 2 `scales`
- **ChordProgression library**: 2 entries (I-IV-V-I en Sol, La-Fa-Do-Sol)
- `seedScalesLibrary()` is idempotent and runs on every seed (not guarded by domain-data check)

### 3. CLAUDE.md closing rule

Added a mandatory checklist at end of every `/grill-with-docs` session to list pages without `specs/ui/` files. Prevents future spec gaps. (commit `2bdd4db`)

## Current state of open issues

| #       | Title                                                            | Status                                                         |
| ------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| #34     | Scales exercise type                                             | Open — backend + frontend partially implemented; spec complete |
| #35     | Repertoire exercise type                                         | Open — not started                                             |
| #36     | Random content for Strumming / Chord Changes / Chord Progression | Open                                                           |
| #145    | Session Load metric + dashboard indicator                        | Open — ADR-0032 written, not implemented                       |
| #11–#21 | Statistics, Mastery, Export, Import, Onboarding, etc.            | Open — future roadmap                                          |

## What's implemented (summary)

- Exercise CRUD with type system: `free`, `strumming`, `chord_changes`, `chord_progression`, `scales`, `fretboard_notes`
- Library: Chords + ChordFingering, StrummingPatterns, ChordProgressions, FretboardDrills, ScaleTypes, Scales + ScaleFingerings, Books
- Practice generation (template blocks, selection algorithm, physicalIntensity ordering, warmup flag)
- Practice execution: strumming renderer, chord diagram, fretboard_notes quiz loop, scales SVG diagram
- Dashboard (basic)
- physicalIntensity (0–5) and isWarmup flag on Exercise

## UI specs inventory (complete as of this session)

All 31 spec files in `specs/ui/` are populated. No pending specs.

## Key architectural references

- `CLAUDE.md` — dev workflow, UI conventions, issue workflow
- `CONTEXT.md` — domain glossary
- `DESIGN.md` — PrimeNG Aura, Midnight Cyan tokens, layout patterns
- `docs/adr/` — 34 ADRs; latest is ADR-0034 (Scale library entity)

## Next session starting points

Likely candidates (in rough priority order):

1. **Implement `scales` exercise type frontend** — specs exist in `specs/ui/scales-exercise-form.spec.md` and `specs/ui/scales-execution.spec.md`. Issue #34 tracks this. Backend is done; needs Angular components.
2. **Implement `fretboard_notes` frontend** — specs exist (`fretboard-notes-exercise-form.spec.md`, `fretboard-notes-execution.spec.md`). Backend done.
3. **Session Load metric** (#145) — ADR-0032 written. Needs backend calculation + dashboard UI.
4. **Repertoire exercise type** (#35) — not started.

## Suggested skills

- `/grill-with-docs` — if designing new features before implementation
- `/spec-ui <page-name>` — after any `/grill-with-docs` session, to generate UI specs
- `/to-issues` — to break a designed feature into implementation issues

## Dev commands reminder

```bash
docker compose up                                          # start everything
docker compose exec backend npx prisma db seed             # re-seed
docker compose exec backend npx prisma migrate dev --name <name>  # migration
docker compose run --rm backend npm test                   # backend tests
```
