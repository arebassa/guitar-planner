# Instructions Gate

## Metadata

- **Type**: component (cross-cutting behavior across existing components — no new route)
- **New file**:
  - `frontend/src/app/infrastructure/shared/instructions-gate-overlay.component.ts` — `app-instructions-gate-overlay`
- **Files touched**:
  - `frontend/src/app/infrastructure/practices/practice-execution-page.component.ts` — owns the `instructionsGateActive`/`instructionsGateAcknowledged` signals, the resolution + reset-on-exercise-change logic, the confirm/skip handlers, renders the overlay.
  - `frontend/src/app/infrastructure/practices/practice-execution-orchestrator.ts` — new pure `instructionsGateApplies()` method.
  - `frontend/src/app/infrastructure/shared/exercise-execution-shell.component.ts` — its existing inline instructions block becomes a `p-accordion`, default open/closed driven by a new `@Input`.
  - `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts` — new checkbox (own delta, see `specs/ui/exercise-form-base-fields.spec.md`).
  - `frontend/src/app/infrastructure/settings/settings-page.component.ts` — new section (own delta, see `specs/ui/settings-page.spec.md`).
- **Route**: `/practices/:id/execute` (no new route — modifies the existing execution screen)

## Purpose

Let a student read an Exercise's instructions in full, undistracted, before the exercise's own pre-start configuration screen even appears — for Exercises complex enough that their author (or the student's own global preference) wants a deliberate read-first step instead of instructions being just another always-visible block competing with the "Empezar" button. See `CONTEXT.md`'s "Instructions Gate" entry and `docs/adr/0068-instructions-gate.md` for the full behavioral decision — this spec is the pixel-level implementation of it.

## Prerequisites

Domain model changes this UI depends on (implemented per ADR-0068 — items 1 and 3 shipped in issues #498/#499; item 2 below is this issue's own backend delta, revised from the original draft):

1. `Exercise.instructionsGateRecommended: boolean` (backend + frontend domain model), default `false`. `CreateExercise`/`UpdateExercise` validate it can only be `true` when `instructions` is non-empty. (Issue #498.)
2. **Revised from the original draft**: `PlannedExercise` gains `exerciseInstructionsGateRecommended: boolean` — **live-joined from the Exercise**, not a `snapshot*` Functional Snapshot field. This mirrors the existing `exerciseInstructions: string | null` field exactly (same naming prefix, same `pe.exercise?.X ?? default` mapping in both `database-practice.adapter.ts` and `database-execution.adapter.ts`, same narrow `exercise: { select: { instructions: true, instructionsGateRecommended: true } }` include) — not a new Prisma column, no migration, no changes to `GeneratePractice`/`StartQuickPractice`. Deliberate: instructions (and whether reading them is worth gating on) are reference/guidance content, not something that needs to stay historically frozen the way `snapshotDifficulty`/`snapshotSuccessCriteria` do — if an Exercise's instructions or gate recommendation are edited after a Practice was generated but before that Exercise's turn comes up, the _current_ recommendation should apply, not a stale one from generation time. `database-dashboard.adapter.ts`'s own separate `exercise: { select: ... } }` include (used by `findActivePractice()`) needs the same widening.
3. `UserSettings.instructionsGatePreference: 'respect_exercise' | 'always' | 'never'` (backend + frontend domain model), default `'respect_exercise'`. (Issue #499.)
4. Frontend: `frontend/src/app/domain/user-settings.ts` gains `export type InstructionsGatePreference = 'respect_exercise' | 'always' | 'never'` and `instructionsGatePreference: InstructionsGatePreference` on `UserSettings`. `frontend/src/app/domain/practice.ts`'s `PlannedExercise` gains `exerciseInstructionsGateRecommended: boolean` right next to the existing `exerciseInstructions: string | null`.

## State

### `PracticeExecutionOrchestrator` (addition)

```ts
instructionsGateApplies(
  recommended: boolean,
  preference: InstructionsGatePreference,
): boolean {
  if (preference === 'always') return true
  if (preference === 'never') return false
  return recommended // 'respect_exercise'
}
```

Pure function, unit-tested independently (`practice-execution-orchestrator.spec.ts`) — same convention as every other piece of execution logic in this class.

### `PracticeExecutionPageComponent` (additions)

**Revised from the original draft**: implemented as a `computed()` chain, not a `signal()` reset by the shared per-exercise effect (the pattern used by `maximized`/`exerciseStarted`). Reason: the Quick Practice auto-start effect (constructor, existing) calls `onStartClicked()` the instant the dynamic exercise component is created, and that call needs `instructionsGateActive()` to be correct _synchronously_ at read time. Angular gives no ordering guarantee between two effects reacting to the same signal change in the same tick — if the gate were a signal reset by a _separate_ effect, `onStartClicked()`'s guard could read a stale (previous-exercise) value depending on which effect happens to run first. A `computed()` has no such hazard: it is always current on read, pull-based, no registration-order dependency.

- `readonly instructionsGatePreference = signal<InstructionsGatePreference>('respect_exercise')` — populated from `UserSettings` in `ngOnInit()`, same fetch call already used for `keybindings`/`guitarProDisplay`/`defaultMetronomePresetId`:
  ```ts
  this.instructionsGatePreference.set(settings.instructionsGatePreference ?? 'respect_exercise')
  ```
- `private readonly instructionsGateAcknowledgedForExerciseId = signal<string | null>(null)` — the id of the last exercise whose gate was confirmed, or `null`. Storing the id itself (rather than a plain boolean reset by an effect) is what makes "acknowledged" naturally scoped to the current exercise, with no separate reset step needed when the exercise changes.
- `readonly instructionsGateApplies = computed<boolean>(() => { ... })` — derives from `currentExercise()?.exerciseInstructionsGateRecommended` and `instructionsGatePreference()` via `orchestrator.instructionsGateApplies()`; `false` when there is no current exercise.
- `readonly instructionsGateAcknowledged = computed<boolean>(() => this.instructionsGateAcknowledgedForExerciseId() === (this.currentExercise()?.id ?? null))` — drives whether the shell's inline instructions block starts collapsed.
- `readonly instructionsGateActive = computed<boolean>(() => this.instructionsGateApplies() && !this.instructionsGateAcknowledged())` — the one the template and `onStartClicked()`'s guard actually read.

## Template

### `PracticeExecutionPageComponent` — relevant excerpt

```
div.execution-page
  ... (unchanged: session bar, paused banner)

  div.execution-content
    ... (rest-card / exercise-execution-shell / all-done — unchanged, shell gains
         [instructionsExpandedByDefault]="!instructionsGateAcknowledged()")

  ... (unchanged: bottom panel)

  ── Existing: Pre-Start Countdown overlay ────────────────────────
  @if (preStartCountdownActive())
    app-start-countdown-overlay ... (unchanged)

  ── New: Instructions Gate overlay, sibling of the shell/countdown ──
  @if (instructionsGateActive())
    app-instructions-gate-overlay
      [exerciseName]: currentExercise()!.snapshotExerciseName
      [instructionsHtml]: currentExerciseInstructions()
      (confirmed): onInstructionsGateConfirmed()
      (skip): onInstructionsGateSkip()
```

Rendered exactly like `app-start-countdown-overlay` — top-level, sibling of the shell, not nested inside it, so it can be a true full-viewport fixed overlay regardless of the shell's own layout. The shell underneath keeps rendering normally (not-started, showing its own pre-start configuration and a real "Empezar" it's not yet reachable behind the overlay) — same technical pattern as the existing Pre-Start Countdown overlay, not a conditional that removes the shell from the DOM.

### `InstructionsGateOverlayComponent` — full template

```
div.instructions-gate-overlay
  div.instructions-gate-overlay__card
    h2.instructions-gate-overlay__title  {{ exerciseName }}
    h3.instructions-gate-overlay__subtitle  {{ 'execution.instructions_gate.subtitle' | translate }}

    div.instructions-gate-overlay__body.rich-text [innerHTML]="instructionsHtml"

    div.instructions-gate-overlay__actions
      p-button [text] severity="secondary"
        [label]: 'execution.action.skip' | translate
        (onClick): skip.emit()
      p-button
        [label]: 'execution.instructions_gate.confirm' | translate
        (onClick): confirmed.emit()
```

No skip-by-tapping-the-backdrop (unlike Pre-Start Countdown's tap-anywhere-to-skip) — the two actions are explicit buttons only, since accidentally dismissing unread instructions with a stray tap would defeat the entire feature; Pre-Start Countdown's tap-to-skip is fine because skipping it costs the student nothing but a few seconds, while accidentally skipping past instructions could mean missing something that matters.

## Interactions

- **`onInstructionsGateConfirmed()`** (new, on `PracticeExecutionPageComponent`):
  ```ts
  onInstructionsGateConfirmed(): void {
    this.instructionsGateAcknowledgedForExerciseId.set(this.currentExercise()?.id ?? null)
    if (this.isQuickPractice()) {
      this.onStartClicked()
    }
  }
  ```
  Setting the acknowledged-exercise-id is what flips `instructionsGateActive()` to `false` on the next read — no separate "deactivate" step, since `instructionsGateActive` is derived, not stored.
  For a Template-based Practice this just reveals the shell's normal pre-start screen — the student still presses the shell's own real "Empezar" separately, same as always. For Quick Practice, ADR-0067's "no second click" guarantee means confirming the gate must itself relaunch the auto-start `onStartClicked()` immediately called once by the same constructor effect (`execution-maximized-mode.spec.md` doesn't cover this effect — see `practice-execution-page.spec.md`'s existing "Auto-start, no second Empezar" note) — that first automatic call is now a no-op (see `onStartClicked()` guard below) because the gate was active when it fired.
- **`onInstructionsGateSkip()`** (new): calls `this.skipExercise()` directly — the exact same method the shell's own footer Saltar button calls. Not a separate skip implementation; the overlay's Saltar is a stand-in for the real one it's currently covering.
- **`onStartClicked()`** (existing method, gains one new guard line at the top):
  ```ts
  onStartClicked(): void {
    if (this.instructionsGateActive()) return
    if (this.preStartCountdownSeconds > 0) {
      this.beginPreStartCountdown(this.preStartCountdownSeconds)
    } else {
      this.activateExercise()
    }
  }
  ```
  Guards the Quick Practice auto-start effect's automatic call (which fires unconditionally the instant the dynamic component exists, unaware of the gate) — for a manual click this guard is unreachable in practice, since the shell's own "Empezar" button is visually behind the overlay and cannot be clicked while it applies.
- **`ngOnInit()`** (existing method, one addition to the settings fetch already there):
  ```ts
  this.instructionsGatePreference.set(settings.instructionsGatePreference ?? 'respect_exercise')
  ```

### `ExerciseExecutionShellComponent` — relevant addition

- `@Input() instructionsExpandedByDefault = true` — `true` keeps every existing consumer (any exercise where the gate never applied, or doesn't exist yet at all for older data) exactly as it behaves today: instructions always shown expanded. The execution page passes `!instructionsGateAcknowledged()`.
- Its existing `@if (!maximized && instructionsHtml)` block becomes:
  ```
  @if (!maximized && instructionsHtml)
    section.exercise-shell__instructions
      p-accordion [value]="instructionsExpandedByDefault ? 'instructions' : null"
        p-accordion-panel value="instructions"
          p-accordion-header  {{ 'execution.exercise.instructions' | translate }}
          p-accordion-content
            div.rich-text [innerHTML]="instructionsHtml"
  ```
  Same collapsible pattern already used by `exercise-books-section.component.ts` (`DESIGN.md`'s "Collapsible section → `p-accordion`" convention). `[value]` re-evaluates on every change detection pass tied to `instructionsExpandedByDefault`, so the block's open/closed state tracks the current exercise correctly even though the shell instance itself is reused across exercises within a Practice — same reasoning already documented for the metronome widget's own per-exercise resets.

## Layout

### Overlay backdrop

`position: fixed; inset: 0; z-index: 1000` (same z-index as `.start-countdown-overlay` — the two are mutually exclusive in practice, since confirming the gate is what allows Pre-Start Countdown to ever run, but sharing the constant keeps both "topmost" if that assumption is ever broken). Background: `rgba(15, 23, 42, 0.94)` (same value as `.start-countdown-overlay`, for visual consistency between the two full-screen pre-exercise moments). Centers its card via `display: flex; align-items: center; justify-content: center; padding: 24px` (padding so the card never touches the viewport edge on short screens).

### Card

`background: var(--surface-card); border: 1px solid var(--surface-border); border-radius: 12px; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4)`. `width: 640px; max-width: 100%; max-height: 85vh; display: flex; flex-direction: column`. Padding `24px` on the title/subtitle and actions row; the body area gets its own inner padding so its scrollbar (if any) doesn't sit flush against the rich text.

### Title / subtitle

Title (`exerciseName`): `--text-xl`, weight 600, `color: var(--text-color)`, matches the shell's own `.exercise-shell__title` scale so the overlay reads as the same "screen" the student is about to land on. Subtitle: `--text-sm`, `color: var(--text-color-secondary)`, `margin-top: 4px`.

### Body (instructions)

`flex: 1; min-height: 0; overflow-y: auto; margin: 16px 0`. Uses the shared `.rich-text` class (per `DESIGN.md`'s "Rich text fields" convention) so stored HTML renders with the same paragraph/list/bold styling as everywhere else it's displayed — just larger: `font-size: var(--text-base)` (up from the shell's own inline block, which inherits the ambient body size — this is the "más destacado" prominence decided in the grill session).

### Actions row

`display: flex; justify-content: flex-end; gap: 8px; padding-top: 16px; border-top: 1px solid var(--surface-border)` — the divider visually separates the (possibly scrolled) body from the always-visible action row, so it's clear the buttons aren't part of the scrollable content. Saltar (secondary/ghost) first, confirm (primary) last — same left-to-right severity ordering as the shell's own footer and every other dialog in the app.

## Responsive

| Element         | Mobile (< 768px)                                                                                                                                                                                                                             | Desktop (≥ 768px)                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Card width      | `100%` minus the backdrop's `24px` padding → effectively full-width with margins                                                                                                                                                             | `640px`, centered                 |
| Card max-height | `90vh` (slightly more breathing room than desktop, screen is already narrow)                                                                                                                                                                 | `85vh`                            |
| Actions row     | Both buttons full-width, stacked (`flex-direction: column-reverse` — confirm on top, matching the app's existing mobile dialog-footer convention, e.g. the Quick Practice duration dialog's own `@media (max-width: 767px)` footer override) | Inline, right-aligned, auto width |
| Title/subtitle  | Same sizes — already comfortable on mobile                                                                                                                                                                                                   | Same                              |

## Loading state

N/A — this is a client-side-only overlay with no data fetching of its own; `instructionsHtml`/`exerciseName` come from the already-loaded Functional Snapshot, `instructionsGatePreference` from the settings fetch already covered by `practice-execution-page.spec.md`'s `## Loading state`. If that settings fetch fails, `instructionsGatePreference` stays at its `'respect_exercise'` default (same `catch { // keep defaults }` already wrapping the whole `ngOnInit` settings block) — the gate still resolves correctly off the Exercise's own recommendation.

## Empty states

N/A — the overlay only ever renders when `instructionsGateActive()` is `true`, which itself required `instructions` to be non-empty at Exercise-creation time (Prerequisite #1) — there is no reachable state where the overlay is open with empty `instructionsHtml`.

## CSS classes

```css
/* instructions-gate-overlay.component.ts */
.instructions-gate-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.94);
}

.instructions-gate-overlay__card {
  width: 640px;
  max-width: 100%;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  padding: 24px;
}

.instructions-gate-overlay__title {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--text-color);
  margin: 0;
}

.instructions-gate-overlay__subtitle {
  font-size: var(--text-sm);
  font-weight: 400;
  color: var(--text-color-secondary);
  margin: 4px 0 0;
}

.instructions-gate-overlay__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 16px 0;
  font-size: var(--text-base);
}

.instructions-gate-overlay__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--surface-border);
}

@media (max-width: 767px) {
  .instructions-gate-overlay__card {
    max-height: 90vh;
  }

  .instructions-gate-overlay__actions {
    flex-direction: column-reverse;
  }

  .instructions-gate-overlay__actions .p-button {
    width: 100%;
  }
}
```

No new CSS classes on `exercise-execution-shell.component.ts` — the inline instructions block's markup changes to use `p-accordion`'s own classes (`p-accordion-header`, `p-accordion-content`), no bespoke styling needed beyond what the shared `p-accordion` usage elsewhere already relies on.

## i18n keys

| Key                                    | Spanish                                |
| -------------------------------------- | -------------------------------------- |
| `execution.instructions_gate.subtitle` | Lee las instrucciones antes de empezar |
| `execution.instructions_gate.confirm`  | He leído las instrucciones             |

Reused unchanged: `execution.action.skip` ("Saltar"), `execution.exercise.instructions` ("Instrucciones" — now the `p-accordion-header` label instead of a plain `<h3>`).

## Validation

N/A on this component — no form. The upstream Exercise-form validation ("gate can only be enabled when `instructions` is non-empty") belongs to `specs/ui/exercise-form-base-fields.spec.md`'s own `## Validation` section, not here.
