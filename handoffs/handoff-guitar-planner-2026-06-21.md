# Handoff — 2026-06-21

## Repo

`/Users/arnau/guitarplanner/guitar-planner` · branch `main`

---

## What was done this session

### 1. Fixed and merged ExerciseFormBaseFieldsComponent (PR #58, issue #57)

The component template was broken (all `ctrl('')` bindings with empty field names due to a failed sed replacement). It was fully rewritten from scratch. The component is now live on `main`:

- `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts`
- `frontend/src/app/infrastructure/exercises/forms/exercise-form-base.utils.ts`
- `free-exercise-form`, `strumming-exercise-form`, `chord-changes-exercise-form` — all refactored to use the base component

### 2. Updated all exercise form UI specs

The three existing specs were updated to reference `ExerciseFormBaseFieldsComponent` instead of duplicating the base sections:

- `specs/ui/free-exercise-form.spec.md`
- `specs/ui/strumming-exercise-form.spec.md`
- `specs/ui/chord-changes-exercise-form.spec.md`
- `specs/ui/exercise-form-base-fields.spec.md` ← new, then redesigned (see below)

### 3. Design session: visual redesign of ExerciseFormBaseFieldsComponent

A full `/grill-with-docs` session produced a complete new design. Key decisions:

| Decision          | Choice                                                                                |
| ----------------- | ------------------------------------------------------------------------------------- |
| Collapsible scope | Entire component as one unit (not just "Avanzado")                                    |
| Collapsed header  | Shows exercise name (placeholder if empty)                                            |
| Section headers   | Removed (Identificación / Propiedades / Avanzado / Adjuntos)                          |
| Dificultad        | `p-rating` (stars) replacing `p-selectbutton`                                         |
| Favorito          | `p-toggleswitch` replacing `p-togglebutton`                                           |
| Prioridad         | `p-select` with color icons (▼ gray / ▬ neutral / ▲ amber) replacing `p-selectbutton` |
| Layout row 2      | `auto auto 1fr` grid: Dificultad + BPM + Categorías                                   |
| URL               | Moved to Opciones avanzadas                                                           |
| Notas             | Moved to Opciones avanzadas                                                           |
| Criterio de éxito | New `app-success-criterion-field` replacing free `<textarea>`                         |
| "Avanzado" label  | Renamed to "Opciones avanzadas"                                                       |
| Adjuntos          | No `p-card` wrapper, simple `div.field` with label                                    |

### 4. Designed SuccessCriterionFieldComponent

A new domain concept: structured success criterion with 4 types. Full design captured in:

- `specs/ui/success-criterion-field.spec.md`
- `docs/adr/0022-structured-success-criterion.md`
- `CLAUDE.md` — ADR-0022 added to key decisions

Criterion types:

| Code                      | UI label               | Execution widget               |
| ------------------------- | ---------------------- | ------------------------------ |
| `free`                    | Criterio libre         | Static HTML (p-editor in form) |
| `bpm_target`              | BPM objetivo           | Static label "Objetivo: X BPM" |
| `repetitions`             | Repeticiones con éxito | Counter +/− (accumulates)      |
| `consecutive_repetitions` | Series sin fallos      | Counter +/− + reset on failure |

Component is a `ControlValueAccessor`. Default type is `free` (never null). Help text shown for structured types. Layout: `p-select` (type) + `p-inputnumber` (value) on same row, content area below.

---

## Open issues (nothing implemented yet)

| Issue                                                       | Title                                                               | Depends on |
| ----------------------------------------------------------- | ------------------------------------------------------------------- | ---------- |
| [#59](https://github.com/arebassa/guitar-planner/issues/59) | Backend: structured success criterion (DB migration, port, plugins) | —          |
| [#60](https://github.com/arebassa/guitar-planner/issues/60) | Frontend: `SuccessCriterionFieldComponent`                          | —          |
| [#61](https://github.com/arebassa/guitar-planner/issues/61) | Frontend: rediseño visual `ExerciseFormBaseFieldsComponent`         | #60        |

**Recommended implementation order**: #60 → #61 → #59 (or #59 in parallel; frontend uses `description` field temporarily for backend compat until #59 lands).

---

## Key files to read before implementing

| File                                                                                     | Why                                                                                        |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `specs/ui/exercise-form-base-fields.spec.md`                                             | Full spec of the redesigned component (layout, controls, CSS, i18n)                        |
| `specs/ui/success-criterion-field.spec.md`                                               | Full spec of the criterion field component                                                 |
| `docs/adr/0022-structured-success-criterion.md`                                          | Architecture decisions for the criterion system                                            |
| `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts` | Current (working) implementation to be redesigned                                          |
| `frontend/src/app/infrastructure/exercises/forms/exercise-form-base.utils.ts`            | `createBaseExerciseFormControls()` and `extractBaseExercisePayload()` — both need updating |
| `frontend/src/assets/i18n/es.json`                                                       | i18n file — needs new `exercise.criterion.*` keys and `exercise.field.name_placeholder`    |
| `DESIGN.md`                                                                              | Authoritative UI reference — read before touching any component                            |

---

## Temporary backend compatibility note

Until issue #59 is implemented, `extractBaseExercisePayload()` must continue sending `description` to the backend:

- Criterion type `free`: `description = criterion.content`
- Structured types: `description = JSON.stringify(criterion)`

The backend field is `description String?` on Exercise and `snapshotSuccessCriterion String?` on PlannedExercise.

---

## Current branch state

`main` is clean. All work for the next session goes on `feature/issue-60-success-criterion-field` and then `feature/issue-61-base-fields-redesign`.

---

## Suggested skills

- `/verify` — after implementing #60 or #61, use this to verify the UI in the browser before committing
- `/grill-with-docs` — if any design questions arise during implementation of the criterion execution widget (issue #59 UI part)
