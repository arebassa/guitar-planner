# SpiderwalkDrillForm

## Metadata

- **Type**: page (contains a reusable child component)
- **Page selector**: `app-library-spiderwalk-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-spiderwalk-drill-form-page.component.ts`
- **Form selector**: `app-spiderwalk-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/spiderwalk-drill-form.component.ts`
- **Route (create)**: `/library/spiderwalk-drills/new`
- **Route (edit)**: `/library/spiderwalk-drills/:id/edit`
- **Route (view, read-only)**: same page component, `route.data.viewOnly = true` sets `readOnly` on the child form (unchanged from current implementation)

## Purpose

Form to create/edit a `SpiderwalkDrill`: a name and an explicit, ordered sequence of Steps (finger, fret, string, and technique — every field required and explicit, no drill-level default), edited through a compact chip list with a single shared detail panel, alongside a live AlphaTab preview synced to whichever Step is selected. See ADR-0050.

## Domain model change (backend + frontend, not just this page)

This redesign removes `SpiderwalkDrill.defaultTechnique` entirely — every `SpiderwalkStep.technique` becomes required (never `null`). This is a cross-cutting change beyond this one page:

- `backend/prisma/schema.prisma`: drop the `defaultTechnique` column from `SpiderwalkDrill` (migration — no backfill, existing rows are disposable).
- `backend/src/domain/model/spiderwalk-drill.entity.ts`: remove `validateDefaultTechnique`; `validateSteps` requires `step.technique` to be one of `EXECUTION_TECHNIQUES` (never `null`).
- `backend/src/application/usecases/{Create,Update}SpiderwalkDrill.ts`, `backend/src/domain/ports/spiderwalk-drill.repository.ts`, `backend/src/infrastructure/adapters/spiderwalk-drill/database-spiderwalk-drill.adapter.ts`: drop `defaultTechnique` from payloads/mappers.
- `frontend/src/app/domain/spiderwalk-drill.ts`: `SpiderwalkStep.technique: ExecutionTechnique` (required); `SpiderwalkDrill` drops `defaultTechnique`.
- `frontend/src/app/infrastructure/shared/spiderwalk-score-builder.ts`: `buildSpiderwalkScore(steps, tempo, alphaTab)` — drops the `defaultTechnique` parameter; every step's technique is read directly (`step.technique`, never `?? defaultTechnique`).
- `frontend/src/app/infrastructure/exercise-types/spiderwalk-execution.component.ts`: update its `buildSpiderwalkScore(...)` call to the new signature.
- `frontend/src/app/infrastructure/exercises/forms/spiderwalk-exercise-form.component.ts`: drop the "Técnica por defecto" row from the drill summary (`exercise.spiderwalk.summary.default_technique` row removed entirely, no replacement) — see `specs/ui/spiderwalk-exercise-form.spec.md` (separate spec, not covered here).
- ADR-0050 and `CONTEXT.md` already updated to reflect this (see Decision 4 and the `Execution Technique`/`Spiderwalk Step` glossary entries).

## State (page component `app-library-spiderwalk-drill-form-page`)

Unchanged from current implementation:

```ts
drillId = signal<string | null>(null)
drill = signal<SpiderwalkDrill | null>(null)
saving = signal(false)
loading = signal(false)
loadError = signal(false)
viewOnly = signal(false) // set from route.data.viewOnly in ngOnInit
spiderwalkDrillService = inject(SpiderwalkDrillService)
router = inject(Router)
route = inject(ActivatedRoute)
messageService = inject(MessageService)
t = inject(TranslateService)
```

## State (form component `app-spiderwalk-drill-form`)

```ts
@Input() initialValue: SpiderwalkDrill | null = null
@Input() saving = false
@Input() readOnly = false
@Output() formSaved = new EventEmitter<SpiderwalkDrillFormValue>()
@Output() cancelled = new EventEmitter<void>()

form = new FormGroup({
  name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(1)] }),
})

steps = signal<SpiderwalkStep[]>([])

// Index into steps() of the step currently shown in the detail panel.
// null only when steps().length === 0 (nothing to select).
selectedStepIndex = signal<number | null>(null)

selectedStep = computed<SpiderwalkStep | null>(() => {
  const idx = this.selectedStepIndex()
  const list = this.steps()
  return idx !== null && idx < list.length ? list[idx] : null
})

isTouched = signal(false)

// Preview (unchanged from current implementation)
displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
isPlaying = signal(false)
isMuted = signal(false)
previewLoading = signal(true)
previewError = signal(false)

// Chip grid sizing — recalculated by chipListResizeObserver (see Interactions)
chipWidthPx = signal(140)   // shrinks below 140 only when even 4 columns don't fit at 140
chipColumns = signal(4)     // always a multiple of 4, minimum 4

// Technique options for the detail panel's p-select — exactly the 4 explicit
// values, no "inherit"/null entry (that concept no longer exists, ADR-0050 decision 4)
techniqueOptions = EXECUTION_TECHNIQUES.map((value) => ({
  value,
  label: `library.spiderwalk_drill.technique.${value}`,
}))

displayModeOptions = [
  { value: 'tab', label: 'library.spiderwalk_drill.display.tab' },
  { value: 'score', label: 'library.spiderwalk_drill.display.score' },
  { value: 'scoretab', label: 'library.spiderwalk_drill.display.scoretab' },
]

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const items: ValidationItem[] = []
  if (!form.controls.name.value?.trim())
    items.push({ key: 'validation.spiderwalk_drill.name_required', fieldId: 'drill-name' })
  if (steps().length === 0)
    items.push({ key: 'validation.spiderwalk_drill.steps_required', fieldId: '' })
  return items
})

canSave = computed(() => form.valid && steps().length > 0)

t = inject(TranslateService)

private renderDebounceRef: ReturnType<typeof setTimeout> | null = null
private api?: import('@coderline/alphatab').AlphaTabApi
private alphaTabModule?: typeof import('@coderline/alphatab')
private previewResizeObserver?: ResizeObserver
private chipListResizeObserver?: ResizeObserver
```

```ts
@ViewChild('previewContainer') private previewContainer?: ElementRef<HTMLDivElement>
@ViewChild('chipListContainer') private chipListContainer?: ElementRef<HTMLDivElement>
```

`STEP_FIELD_BOUNDS` stays exactly as today — unchanged:

```ts
const STEP_FIELD_BOUNDS: Record<'finger' | 'fret' | 'string', readonly [number, number]> = {
  finger: [1, 4],
  fret: [0, 22],
  string: [1, 6],
}
```

## Template

### Page shell (page component)

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header — the shell owns the back button, title, loading skeleton (`largeSkeletonHeight="320px"`) and load-error message. `contentWidth="fluid"` (needed for the full-width AlphaTab preview inside Section 2). `showSaveButton` is left at its default `false`: the projected `app-spiderwalk-drill-form` renders its own Guardar/Cancelar row.

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.spiderwalk_drill.view_title'
              : drillId() ? 'library.spiderwalk_drill.edit_title'
              : 'library.spiderwalk_drill.new_title'
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="library.spiderwalk_drill.load_error"
  contentWidth="fluid"
  largeSkeletonHeight="320px"
  (back): navigateBack()

  ng-template formPageShellContent
    app-spiderwalk-drill-form
      [initialValue]: drill()
      [saving]: saving()
      [readOnly]: viewOnly()
      (formSaved): onSaved($event)
      (cancelled): navigateBack()
```

### Section 1 — Nombre [base] — unchanged

```
div.section-card
  h2.section-title → 'library.spiderwalk_drill.section.name' | translate
  div.form-field
    label.form-label for="drill-name" → 'library.spiderwalk_drill.field.name' | translate
    input pInputText id="drill-name"
      formControlName="name"
      style="width:100%"
      [placeholder]: 'library.spiderwalk_drill.field.name_placeholder' | translate
      (blur): isTouched.set(true)
    @if isTouched() && form.controls.name.invalid
      span.error-text → 'validation.spiderwalk_drill.name_required' | translate
```

### Section 2 — Steps [type-specific]

No more "Técnica por defecto" section — removed entirely (ADR-0050 decision 4).

```
div.section-card
  h2.section-title → 'library.spiderwalk_drill.section.steps' | translate

  div.steps-section
    // ── Preview AlphaTab (full width, above the editor) — unchanged from current ──
    div.preview-panel
      div.preview-toolbar
        p-selectbutton [options]: displayModeOptions ... (unchanged, see current implementation)
        div.preview-toolbar-actions
          p-button play/pause (unchanged)
          p-button mute/unmute (unchanged)
      div.preview-container-wrap
        @if steps().length === 0
          p-message severity="info" → 'library.spiderwalk_drill.preview.empty' | translate
        @else if previewError()
          p-message severity="error" → 'library.spiderwalk_drill.preview.error' | translate
        @else if previewLoading()
          p-progressspinner
        div #previewContainer.preview-container [class.preview-container--hidden]: steps().length===0 || previewError()

    // ── Chip list ──
    div.steps-editor
      @if steps().length === 0
        p.help-text → 'library.spiderwalk_drill.field.no_steps' | translate
      @else
        div.step-chip-list #chipListContainer
          [style.grid-template-columns]: 'repeat(' + chipColumns() + ', ' + chipWidthPx() + 'px)'
          cdkDropList
          cdkDropListOrientation="mixed"
          (cdkDropListDropped): onStepDropped($event)

          @for (step of steps(); track $index; let i = $index)
            button.step-chip
              type="button"
              cdkDrag
              [cdkDragDisabled]: readOnly
              [class.step-chip--selected]: selectedStepIndex() === i
              [style.width.px]: chipWidthPx()
              [attr.aria-label]: 'library.spiderwalk_drill.step.select' | translate: { number: i + 1 }
              [attr.aria-pressed]: selectedStepIndex() === i
              (click): selectStep(i)

              span.step-chip__label
                {{ 'library.spiderwalk_drill.step.abbr_finger' | translate }}: {{ step.finger }}
                {{ 'library.spiderwalk_drill.step.abbr_fret' | translate }}: {{ step.fret }}
                {{ 'library.spiderwalk_drill.step.abbr_string' | translate }}: {{ step.string }}
                {{ 'library.spiderwalk_drill.step.abbr_technique' | translate }}: {{ 'library.spiderwalk_drill.technique_abbr.' + step.technique | translate }}

              @if (!readOnly) {
                button.step-chip__remove
                  type="button"
                  [attr.aria-label]: 'library.spiderwalk_drill.step.remove' | translate
                  [pTooltip]: 'library.spiderwalk_drill.step.remove' | translate
                  tooltipPosition="top"
                  (click): removeStep(i, $event)  // $event.stopPropagation() inside, so it never also triggers selectStep

                  i.pi.pi-times
              }

          @if (!readOnly) {
            button.step-chip.step-chip--add
              type="button"
              [style.width.px]: chipWidthPx()
              [attr.aria-label]: 'library.spiderwalk_drill.step.add' | translate
              (click): addStep()

              i.pi.pi-plus
          }

      // ── Detail panel — shown only when a step is selected ──
      @if (selectedStep(); as step) {
        div.step-detail-panel
          div.step-detail-panel__header
            span.step-detail-panel__title
              → 'library.spiderwalk_drill.step.panel_title' | translate: { number: selectedStepIndex()! + 1 }
            @if (!readOnly) {
              p-button [text] severity="secondary" size="small"
                icon="pi pi-times"
                [label]: 'library.spiderwalk_drill.step.remove' | translate
                (onClick): removeStep(selectedStepIndex()!, $event)
            }

          div.step-detail-panel__fields
            div.step-detail-panel__field
              label.step-field-label for="step-finger" → 'library.spiderwalk_drill.step.finger' | translate
              p-inputnumber id="step-finger"
                [ngModel]: step.finger
                [ngModelOptions]: { standalone: true }
                [min]="1" [max]="4"
                [showButtons]="true" buttonLayout="stacked" [step]="1"
                styleClass="step-input--narrow"
                [disabled]: readOnly
                (onInput): onSelectedStepFieldChange('finger', $event)

            div.step-detail-panel__field
              label.step-field-label for="step-fret" → 'library.spiderwalk_drill.step.fret' | translate
              p-inputnumber id="step-fret"
                [ngModel]: step.fret
                [ngModelOptions]: { standalone: true }
                [min]="0" [max]="22"
                [showButtons]="true" buttonLayout="stacked" [step]="1"
                styleClass="step-input"
                [disabled]: readOnly
                (onInput): onSelectedStepFieldChange('fret', $event)

            div.step-detail-panel__field
              label.step-field-label for="step-string" → 'library.spiderwalk_drill.step.string' | translate
              p-inputnumber id="step-string"
                [ngModel]: step.string
                [ngModelOptions]: { standalone: true }
                [min]="1" [max]="6"
                [showButtons]="true" buttonLayout="stacked" [step]="1"
                styleClass="step-input--narrow"
                [disabled]: readOnly
                (onInput): onSelectedStepFieldChange('string', $event)

            div.step-detail-panel__field.step-detail-panel__field--technique
              label.step-field-label for="step-technique" → 'library.spiderwalk_drill.step.technique' | translate
              p-select id="step-technique"
                [options]: techniqueOptions
                optionLabel="label" optionValue="value"
                [ngModel]: step.technique
                [ngModelOptions]: { standalone: true }
                styleClass="step-technique-select"
                [disabled]: readOnly
                (onChange): onSelectedStepTechniqueChange($event.value)

                ng-template #selectedItem let-opt → opt.label | translate
                ng-template #item let-opt → opt.label | translate
      }

      @if (isTouched() && steps().length === 0)
        span.error-text → 'validation.spiderwalk_drill.steps_required' | translate

app-validation-summary
  [items]: pendingValidations()
  [visible]: isTouched() && !canSave()

@if (!readOnly) {
  div.form-actions
    p-button severity="secondary" [label]: 'action.cancel' | translate (onClick): cancelled.emit()
    span [pTooltip]: firstValidationMsg() tooltipPosition="top"
      p-button [label]: 'action.save' | translate [loading]: saving [disabled]: !canSave() (onClick): onSave()
}
```

## Interactions

- **ngOnInit()**: if `initialValue`: `form.patchValue({ name: initialValue.name })`, `steps.set([...initialValue.steps])`, and if `steps().length > 0` → `selectedStepIndex.set(0)`. If `readOnly`: `form.disable({ emitEvent: false })`. Then `initAlphaTab()` and `initChipListResizeObserver()`.

- **initChipListResizeObserver()**: observes `chipListContainer.nativeElement`'s parent via `ResizeObserver`; on every resize (and once immediately after view init) calls `recomputeChipGrid(containerWidth)`.

- **recomputeChipGrid(containerWidth: number)** — pure sizing logic, no side effects beyond setting `chipWidthPx`/`chipColumns`:

  ```ts
  const GAP = 8
  const PREFERRED_WIDTH = 140
  const columnsAtPreferred = Math.floor((containerWidth + GAP) / (PREFERRED_WIDTH + GAP))
  if (columnsAtPreferred >= 4) {
    this.chipWidthPx.set(PREFERRED_WIDTH)
    this.chipColumns.set(Math.floor(columnsAtPreferred / 4) * 4) // round down to multiple of 4
  } else {
    // Even 4 don't fit at the preferred width — shrink the chip instead of
    // going below 4 columns or introducing horizontal scroll.
    this.chipWidthPx.set(Math.floor((containerWidth - GAP * 3) / 4))
    this.chipColumns.set(4)
  }
  ```

  The chip grid uses CSS Grid (`repeat(chipColumns(), chipWidthPx()px)`) rather than flex-wrap specifically so the browser never fits more than `chipColumns()` chips in a row regardless of leftover space — flex-wrap would pack as many as fit at a given width, which could break the "always a multiple of 4" rule. `justify-content: center` on the grid container centers the block of `chipColumns()` tracks when they don't fill the container's full width.

- **selectStep(index: number)**: `if (this.selectedStepIndex() === index) return` (no-op, re-selecting is a no-op per grill decision). Otherwise `selectedStepIndex.set(index)`.

- **addStep()**: if `readOnly` return. Builds the new step from the _last_ step in the list (unchanged position — always appended at the end, matching current behavior): `{ finger: (last.finger % 4) + 1, fret: min(last.fret + 1, 22), string: last.string, technique: last.technique }` (technique now copies the previous step's explicit value — no more `null`/inherit; first step ever added to an empty drill uses `{ finger: 1, fret: 1, string: 6, technique: 'free_picking' }`). `steps.set([...current, newStep])`; `selectedStepIndex.set(current.length)` (auto-select the new last step); `isTouched.set(true)`; `scheduleRenderPreview()`.

- **removeStep(index: number, event: Event)**: `event.stopPropagation()` (prevents the chip's own click/select handler from also firing when the chip's `×` is clicked). If `readOnly` return. `const wasSelected = this.selectedStepIndex() === index`. `steps.set(steps().filter((_, i) => i !== index))`. Reselection: if the removed step was the selected one — if the new `steps().length === 0`: `selectedStepIndex.set(null)`; else if `index < steps().length` (there's a step at the same position, i.e. it wasn't the last): `selectedStepIndex.set(index)` (the "next" step now occupies this index); else `selectedStepIndex.set(steps().length - 1)` (it was the last — select the new last). If a _different_ (non-selected) step was removed and its index was before the selected one, decrement `selectedStepIndex` by 1 to keep pointing at the same logical step. `isTouched.set(true)`; `scheduleRenderPreview()`.

- **onSelectedStepFieldChange(field: 'finger'|'fret'|'string', event: InputNumberInputEvent)**: same clamping logic as today (`STEP_FIELD_BOUNDS`), applied to `steps()[selectedStepIndex()!]` instead of an index passed from the template. `isTouched.set(true)`; `scheduleRenderPreview()`.

- **onSelectedStepTechniqueChange(technique: ExecutionTechnique)**: updates `steps()[selectedStepIndex()!].technique` (never `null` — the select has no such option). `isTouched.set(true)`; `scheduleRenderPreview()`.

- **onStepDropped(event: CdkDragDrop<SpiderwalkStep[]>)**: if `readOnly` return. Capture `const selected = this.selectedStep()` (object reference) before reordering. `steps.update(s => { const copy = [...s]; moveItemInArray(copy, event.previousIndex, event.currentIndex); return copy })`. Afterwards, re-point the selection at the same step object: `if (selected) this.selectedStepIndex.set(this.steps().indexOf(selected))` — keeps the detail panel showing the step the user was editing, even though its position changed. `isTouched.set(true)`; `scheduleRenderPreview()`.

- **renderPreview()**: unchanged trigger conditions (`steps().length === 0` → skip). Calls `buildSpiderwalkScore(steps(), PREVIEW_TEMPO, alphaTabModule)` — **new signature, no `defaultTechnique` argument**. `api.renderScore(result.score, [0])`.

  Note: an earlier version of this spec called for a `syncHighlightToSelection()` that highlighted the AlphaTab beat matching the selected step via `api.highlightPlaybackRange(beat, beat)`. Dropped — AlphaTab 1.8.4's `_cursorSelectRange` internally no-ops whenever `startBeat === endBeat` (verified against the live preview: 0 highlight elements drawn with the same beat passed twice, 1 drawn when the beats differ), so a single-beat highlight isn't achievable through the public API as originally envisioned. Not pursued further — no preview-highlight-on-selection feature in this iteration.

- **onSave()**: unchanged shape, minus `defaultTechnique`: `formSaved.emit({ name: form.controls.name.value.trim(), steps: steps() })`.

- **ngOnDestroy()**: unchanged, plus `this.chipListResizeObserver?.disconnect()`.

All other page-component interactions (`ngOnInit`, `onSaved`, `navigateBack`) are unchanged from the current implementation.

## Layout

### Page structure — unchanged

Single column, `max-width: 1320px; margin: 0 auto`, `gap: 20px` between section cards (the wide max-width, wider than the app's usual 640-960px form pages, is needed for the full-width AlphaTab preview — unchanged rationale from current implementation).

### Section 2 ("Steps") internal layout

`.steps-section`: flex column, `gap: 24px` — preview panel, then `.steps-editor` (chip list + detail panel), in that order, both full width (no more 2-column steps-preview-grid — the preview is always full-width above, unchanged from the current implementation's most recent layout).

### Chip list (`.step-chip-list`)

CSS Grid, `display: grid`, columns set inline via `[style.grid-template-columns]` from `chipColumns()`/`chipWidthPx()` (see Interactions), `justify-content: center`, `gap: 8px`, `padding: 4px`, `max-height: 420px; overflow-y: auto` (same scroll-cap behavior as the current `.step-list`).

### Detail panel (`.step-detail-panel`)

Full width, directly below the chip list, `margin-top: 16px`. Internally: header row (title + Eliminar button, `justify-content: space-between`), then a fields row (`display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end`) — Dedo/Traste/Cuerda at their compact widths, Técnica flexes to fill remaining space (`flex: 1; min-width: 160px`).

## Responsive

| Element                      | Mobile (< 768px)                                                                                                                                             | Desktop (≥ 768px)                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Page padding                 | 16px                                                                                                                                                         | 24px                                                                   |
| `.step-chip-list` columns    | still computed by `recomputeChipGrid` from the real container width — always a multiple of 4, minimum 4, chip shrinks before column count ever drops below 4 | same algorithm, just naturally yields more columns on wider containers |
| `.step-detail-panel__fields` | wraps (`flex-wrap: wrap`), each field 100% width                                                                                                             | single row, Técnica flexes                                             |
| `.form-actions`              | `flex-direction: column-reverse; align-items: stretch`                                                                                                       | `flex-direction: row; justify-content: flex-end`                       |

## Loading state

While `loading()` is true in edit mode, `app-form-page-shell` shows its built-in skeleton (3 `p-skeleton` blocks, large one at `largeSkeletonHeight="320px"`); on `loadError()` the shell shows `p-message severity="error"` + `'library.spiderwalk_drill.load_error'`. Neither is implemented by this page — both live once, inside the shell. AlphaTab preview shows `p-progressspinner` overlay while `previewLoading()`.

## Empty states

- **No steps** (`steps().length === 0`): the chip list and detail panel are both replaced by `p.help-text → 'library.spiderwalk_drill.field.no_steps'`. The `+` add-chip button still renders (it's how the first step gets created) unless `readOnly`. The preview panel shows its own existing empty message (`'library.spiderwalk_drill.preview.empty'`).
- **Preview render error** (`previewError()`): unchanged, `p-message severity="error"` in the preview panel.

## CSS classes (component-scoped)

```css
.spiderwalk-drill-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1320px;
  width: 100%;
  margin: 0 auto;
}
.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.form-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.error-text {
  color: var(--danger-color);
  font-size: var(--text-sm);
  margin-top: 2px;
}
.help-text {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
  font-style: italic;
}
.section-title {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--text-color);
  margin: 0 0 12px;
}
.section-card {
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  padding: 16px;
}
.steps-section {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.steps-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ── Chip list ── */
.step-chip-list {
  display: grid;
  /* grid-template-columns set inline from chipColumns()/chipWidthPx() */
  justify-content: center;
  gap: 8px;
  padding: 4px;
  max-height: 420px;
  overflow-y: auto;
}
.step-chip {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 20px 8px 10px; /* right padding clears the .step-chip__remove overlay */
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  cursor: pointer;
  font-size: var(--text-sm);
  color: var(--text-color);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.step-chip:hover:not(.step-chip--selected) {
  border-color: var(--primary-color);
}
.step-chip--selected {
  border: 2px solid var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
}
.step-chip--add {
  color: var(--text-color-secondary);
  border-style: dashed;
}
.step-chip--add:hover {
  color: var(--primary-color);
  border-color: var(--primary-color);
}
.step-chip__remove {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-color-secondary);
  cursor: pointer;
  font-size: 10px;
}
.step-chip__remove:hover {
  color: var(--danger-color);
  background: var(--surface-hover);
}

/* ── Detail panel ── */
.step-detail-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.step-detail-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.step-detail-panel__title {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.step-detail-panel__fields {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px;
}
.step-detail-panel__field {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.step-detail-panel__field--technique {
  flex: 1;
  min-width: 160px;
}
.step-field-label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.step-input {
  width: 70px;
}
.step-input--narrow {
  width: 60px;
}
.step-technique-select {
  width: 100%;
}
::ng-deep .step-detail-panel .p-inputnumber-input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 6px 30px 6px 8px !important;
  text-align: left;
}

/* ── Preview panel — unchanged from current implementation ── */
.preview-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  padding: 16px;
}
.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.preview-toolbar-actions {
  display: flex;
  gap: 4px;
}
.preview-container-wrap {
  position: relative;
  min-height: 200px;
  display: flex;
  justify-content: center;
}
.preview-container {
  width: 100%;
  min-height: 200px;
  overflow-x: auto;
  background: #fff;
  border-radius: 4px;
}
.preview-container--hidden {
  visibility: hidden;
}
.preview-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.preview-overlay-message {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
}

.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--surface-border);
}

@media (max-width: 767px) {
  .form-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
  .step-detail-panel__fields {
    flex-direction: column;
    align-items: stretch;
  }
  .step-detail-panel__field--technique {
    min-width: 0;
  }
}
```

## i18n keys

| Key                                                         | Spanish                                        |
| ----------------------------------------------------------- | ---------------------------------------------- |
| `library.spiderwalk_drill.new_title`                        | Nuevo spiderwalk                               |
| `library.spiderwalk_drill.edit_title`                       | Editar spiderwalk                              |
| `library.spiderwalk_drill.load_error`                       | Error al cargar el drill                       |
| `library.spiderwalk_drill.save_error`                       | Error al guardar el drill                      |
| `library.spiderwalk_drill.section.name`                     | Nombre                                         |
| `library.spiderwalk_drill.section.steps`                    | Steps                                          |
| `library.spiderwalk_drill.field.name`                       | Nombre                                         |
| `library.spiderwalk_drill.field.name_placeholder`           | Ej: Araña cromática 1-4                        |
| `library.spiderwalk_drill.field.no_steps`                   | Añade al menos un step para definir el patrón. |
| `library.spiderwalk_drill.technique.hammer_on`              | Hammer-on                                      |
| `library.spiderwalk_drill.technique.pull_off`               | Pull-off                                       |
| `library.spiderwalk_drill.technique.alternate_picking`      | Alternate picking                              |
| `library.spiderwalk_drill.technique.free_picking`           | Picado libre                                   |
| `library.spiderwalk_drill.technique_abbr.hammer_on`         | H                                              |
| `library.spiderwalk_drill.technique_abbr.pull_off`          | P                                              |
| `library.spiderwalk_drill.technique_abbr.alternate_picking` | A                                              |
| `library.spiderwalk_drill.technique_abbr.free_picking`      | L                                              |
| `library.spiderwalk_drill.display.tab`                      | Tablatura                                      |
| `library.spiderwalk_drill.display.score`                    | Pentagrama                                     |
| `library.spiderwalk_drill.display.scoretab`                 | Ambos                                          |
| `library.spiderwalk_drill.step.finger`                      | Dedo                                           |
| `library.spiderwalk_drill.step.fret`                        | Traste                                         |
| `library.spiderwalk_drill.step.string`                      | Cuerda                                         |
| `library.spiderwalk_drill.step.technique`                   | Técnica                                        |
| `library.spiderwalk_drill.step.abbr_finger`                 | D                                              |
| `library.spiderwalk_drill.step.abbr_fret`                   | Tr                                             |
| `library.spiderwalk_drill.step.abbr_string`                 | C                                              |
| `library.spiderwalk_drill.step.abbr_technique`              | Tc                                             |
| `library.spiderwalk_drill.step.select`                      | Seleccionar step {{number}}                    |
| `library.spiderwalk_drill.step.panel_title`                 | Step {{number}}                                |
| `library.spiderwalk_drill.step.remove`                      | Eliminar step                                  |
| `library.spiderwalk_drill.step.add`                         | Añadir step                                    |
| `library.spiderwalk_drill.preview.play`                     | Reproducir                                     |
| `library.spiderwalk_drill.preview.pause`                    | Pausar                                         |
| `library.spiderwalk_drill.preview.mute`                     | Silenciar                                      |
| `library.spiderwalk_drill.preview.unmute`                   | Activar sonido                                 |
| `library.spiderwalk_drill.preview.empty`                    | Añade steps para ver el preview                |
| `library.spiderwalk_drill.preview.error`                    | Error al renderizar el preview                 |
| `validation.spiderwalk_drill.name_required`                 | El nombre es obligatorio                       |
| `validation.spiderwalk_drill.steps_required`                | Añade al menos un step                         |
| `action.save`                                               | Guardar                                        |
| `action.cancel`                                             | Cancelar                                       |
| `action.back`                                               | Volver                                         |

**Removed** (no longer used — remove from `es.json` as part of this change): `library.spiderwalk_drill.section.default_technique`, `library.spiderwalk_drill.field.default_technique`, `library.spiderwalk_drill.technique.inherit`.

## Validation

Items for `<app-validation-summary>`, visible when `isTouched() && !canSave()`:

| Key                                          | fieldId      | Condición                    |
| -------------------------------------------- | ------------ | ---------------------------- |
| `validation.spiderwalk_drill.name_required`  | `drill-name` | `form.controls.name.invalid` |
| `validation.spiderwalk_drill.steps_required` | —            | `steps().length === 0`       |

No per-step validation items exist — every field in the detail panel is either clamped on input (finger/fret/string, via `STEP_FIELD_BOUNDS`, same as today) or has no invalid state to reach (technique is a required `p-select` with no empty/null option, so it always holds one of the 4 valid values).
