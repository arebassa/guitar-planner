# MetronomePresetForm

## Metadata

- **Type**: page-form
- **Selector (page)**: `app-metronome-preset-form-page`
- **File (page)**: `frontend/src/app/infrastructure/metronome/metronome-preset-form-page.component.ts`
- **Selector (fields)**: `app-metronome-preset-form`
- **File (fields)**: `frontend/src/app/infrastructure/metronome/metronome-preset-form.component.ts`
- **Utils file**: `frontend/src/app/infrastructure/metronome/metronome-preset-form.utils.ts` (pure functions — mirrors `strumming-pattern-form.utils.ts`)
- **Route (create)**: `/metronome/presets/new`
- **Route (view)**: `/metronome/presets/:id` (`data: { viewOnly: true }`)
- **Route (edit)**: `/metronome/presets/:id/edit`

## Purpose

Create/edit/view a Metronome Preset: name, compás, and its rhythm-and-sound pattern (edited via a simple 4-control "básico" editor or a full per-pulse grid in "avanzado"), plus an optional tempo Ramp section — per ADR-0064.

## Domain types (new)

`frontend/src/app/domain/metronome-preset.ts`:

```ts
export type CellSound = 'silent' | 'click' | 'beep' | 'wood' | 'cowbell'

export interface MetronomeCell {
  sound: CellSound
  accent: boolean
}

export interface MetronomeBeat {
  subdivisionCount: number // 1–4
  cells: MetronomeCell[] // length === subdivisionCount
}

export type RampMode = 'ceiling' | 'floor' | 'manual'
export type RampTrigger = 'bars' | 'time'

export interface MetronomePreset {
  id: string
  name: string
  mode: 'basic' | 'advanced'
  timeSignature: string
  beats: MetronomeBeat[] // length === beatsPerBar(timeSignature) — see Constants
  rampEnabled: boolean
  rampMode: RampMode | null
  rampOffsetBpm: number | null // ceiling/floor only
  startBpm: number | null // manual only
  maxBpm: number | null // manual only
  rampTrigger: RampTrigger | null
  rampInterval: number | null
  rampIncrementBpm: number | null
  createdAt: string
  updatedAt: string
}
```

Only `mode`, `timeSignature`, and `beats` are persisted for the rhythm/sound part — the basic editor's 4 controls (below) are UI-only, always translated to/from `beats[]`, never stored as their own fields (ADR-0064: "both write the exact same underlying shape").

## Constants (`metronome-preset-form.utils.ts`)

```ts
export const TIME_SIGNATURE_OPTIONS = [
  { label: '2/4', value: '2/4' },
  { label: '3/4', value: '3/4' },
  { label: '4/4', value: '4/4' },
  { label: '5/4', value: '5/4' },
  { label: '6/8', value: '6/8' },
  { label: '7/8', value: '7/8' },
  { label: '9/8', value: '9/8' },
  { label: '12/8', value: '12/8' },
]

// Real-pulse grouping (ADR-0064) — compound signatures group by dotted pulse,
// not a flat eighth-note count. 7/8 defaults to 2+2+3 (3 pulses).
export function beatsPerBar(ts: string): number {
  const GROUPS: Record<string, number> = {
    '2/4': 2,
    '3/4': 3,
    '4/4': 4,
    '5/4': 5,
    '6/8': 2,
    '9/8': 3,
    '12/8': 4,
    '7/8': 3,
  }
  return GROUPS[ts] ?? 4
}

// Default subdivisionCount per pulse when a timeSignature is (re)applied to a
// fresh/basic-derived beats[] — compound meters default each pulse to 3
// (a dotted-quarter's 3 eighths); 7/8's irregular 2+2+3 grouping means pulses
// 1–2 default to subdivisionCount 2, pulse 3 to subdivisionCount 3; every
// simple meter (2/4..5/4) defaults every pulse to subdivisionCount 1.
export function defaultSubdivisionCounts(ts: string): number[] {
  /* ... */
}

export const SOUND_CYCLE: MetronomeCell[] = [
  { sound: 'silent', accent: false },
  { sound: 'click', accent: false },
  { sound: 'click', accent: true },
  { sound: 'beep', accent: false },
  { sound: 'beep', accent: true },
  { sound: 'wood', accent: false },
  { sound: 'wood', accent: true },
  { sound: 'cowbell', accent: false },
  { sound: 'cowbell', accent: true },
]

export const CELL_ICONS: Record<string, string> = {
  silent: '—',
  click: '•',
  'click!': '•!',
  beep: '♪',
  'beep!': '♪!',
  wood: '▪',
  'wood!': '▪!',
  cowbell: '◆',
  'cowbell!': '◆!',
}
export function cellIcon(cell: MetronomeCell): string {
  return CELL_ICONS[cell.sound + (cell.accent ? '!' : '')]
}

export function cellKey(cell: MetronomeCell): string {
  return cell.sound + (cell.accent ? '!' : '')
}

// Cycles one cell to the next SOUND_CYCLE entry (advanced mode).
export function cycleCell(
  beats: MetronomeBeat[],
  pulseIndex: number,
  cellIndex: number,
): MetronomeBeat[] {
  const cur = beats[pulseIndex].cells[cellIndex]
  const next =
    SOUND_CYCLE[
      (SOUND_CYCLE.findIndex((c) => cellKey(c) === cellKey(cur)) + 1) % SOUND_CYCLE.length
    ]
  return beats.map((b, i) =>
    i !== pulseIndex
      ? b
      : {
          ...b,
          cells: b.cells.map((c, j) => (j !== cellIndex ? c : next)),
        },
  )
}

// Resizes one pulse's subdivisionCount — trims from the end when shrinking,
// pads with { sound: 'silent', accent: false } when growing.
export function resizePulse(
  beats: MetronomeBeat[],
  pulseIndex: number,
  newCount: number,
): MetronomeBeat[] {
  /* ... */
}

// Rebuilds beats[] to match a new timeSignature's beatsPerBar — keeps
// existing pulses (by index) that still exist, appends fresh default pulses
// for any new ones, drops trailing pulses that no longer fit.
export function resizeBar(beats: MetronomeBeat[], newTimeSignature: string): MetronomeBeat[] {
  /* ... */
}

// Basic mode ↔ beats[] translation (both directions — see Interactions).
export function beatsFromBasic(
  ts: string,
  everyPulse: boolean,
  subdivisionCount: number,
  sound: CellSound,
  accentFirst: boolean,
): MetronomeBeat[] {
  /* ... */
}
export function basicFromBeats(
  beats: MetronomeBeat[],
): { everyPulse: boolean; subdivisionCount: number; sound: CellSound; accentFirst: boolean } | null // null = not representable in basic form
```

## State

### `MetronomePresetFormPageComponent` (page)

- `preset = signal<MetronomePreset | null>(null)`
- `isEditMode = computed(() => this.preset() !== null)`
- `viewOnly = signal(false)`
- `isTouched = signal(false)`
- `form = new FormGroup({ ...createMetronomePresetFormControls() })`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `metronomePresetService = inject(MetronomePresetService)`
- `router = inject(Router)`, `route = inject(ActivatedRoute)`, `messageService = inject(MessageService)`, `t = inject(TranslateService)`

### `MetronomePresetFormComponent` (fields)

- `@Input({ required: true }) form!: FormGroup<ReturnType<typeof createMetronomePresetFormControls>>`
- `@Input() readonly = false`
- `@Output() touched = new EventEmitter<void>()`
- `formValue = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())))` — same `toSignal`-over-`valueChanges` convention as `StrummingPatternFormComponent`.
- `beatsPerBarCount = computed(() => beatsPerBar(this.formValue()?.timeSignature ?? '4/4'))`
- `showModeSwitchConfirm = signal(false)` — drives the confirm dialog when switching advanced → basic would lose detail (see Interactions).

## FormGroup shape

```ts
export function createMetronomePresetFormControls() {
  return {
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    mode: new FormControl<'basic' | 'advanced'>('basic', { nonNullable: true }),
    timeSignature: new FormControl('4/4', { validators: [Validators.required], nonNullable: true }),
    beats: new FormControl<MetronomeBeat[]>([], { nonNullable: true }),

    // Basic-mode-only controls — UI state, translated to/from `beats` (never sent to the backend directly)
    basicEveryPulse: new FormControl(true, { nonNullable: true }),
    basicSubdivisionCount: new FormControl(1, { nonNullable: true }),
    basicSound: new FormControl<Exclude<CellSound, 'silent'>>('click', { nonNullable: true }),
    basicAccentFirst: new FormControl(true, { nonNullable: true }),

    rampEnabled: new FormControl(false, { nonNullable: true }),
    rampMode: new FormControl<RampMode>('ceiling', { nonNullable: true }),
    rampOffsetBpm: new FormControl<number | null>(20),
    startBpm: new FormControl<number | null>(60),
    maxBpm: new FormControl<number | null>(120),
    rampTrigger: new FormControl<RampTrigger>('bars', { nonNullable: true }),
    rampInterval: new FormControl<number | null>(4),
    rampIncrementBpm: new FormControl<number | null>(2),
  }
}
```

## Template

### Page (`app-form-page-shell`)

```
app-form-page-shell
  [titleText]: isEditMode() ? preset()?.name : null
  titleKey="metronome_preset.new_title"
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="metronome_preset.load_error"
  contentWidth="fluid"   ── the advanced grid can get wide (up to 12/8 × 4 = 48 cells)
  [showSaveButton]: !viewOnly()
  [canSave]: !form.invalid && isTouched()
  [saveTooltip]: pendingValidations()[0]?.key | translate
  [validationItems]: pendingValidations()
  (back): navigateBack()
  (save): onSave()

  ng-template formPageShellContent
    p-card
      app-metronome-preset-form
        [form]: form
        [readonly]: viewOnly()
        (touched): isTouched.set(true)
```

### Fields component — Section 1: Identificación (base-like, always visible)

```
p-floatlabel
  input pInputText id="field-preset-name" [formControl]="ctrl('name')" (blur)="touched.emit()"
  label for="field-preset-name": 'metronome_preset.field.name' | translate

div.field
  label for="field-time-signature": 'metronome_preset.field.time_signature' | translate
  p-selectbutton id="field-time-signature" [options]="timeSignatureOptions" [formControl]="ctrl('timeSignature')"
```

### Fields component — Section 2: Modo

```
div.field
  label: 'metronome_preset.field.mode' | translate
  p-selectbutton [options]="modeOptions" [formControl]="ctrl('mode')" (onChange)="onModeChange($event.value)"
```

### Fields component — Section 3a: Editor básico (`@if (formValue().mode === 'basic')`)

```
div.basic-editor
  div.field
    label: 'metronome_preset.basic.every_pulse' | translate
    p-selectbutton [options]="everyPulseOptions" [formControl]="ctrl('basicEveryPulse')"

  div.field
    label: 'metronome_preset.basic.subdivision' | translate
    p-selectbutton [options]="subdivisionOptions" [formControl]="ctrl('basicSubdivisionCount')"

  div.field
    label: 'metronome_preset.basic.sound' | translate
    p-selectbutton [options]="soundOptions" [formControl]="ctrl('basicSound')"

  div.field-check-row [class.field-check-row--disabled]="readonly"
    p-togglebutton [formControl]="ctrl('basicAccentFirst')" onLabel="..." offLabel="..."
    span: 'metronome_preset.basic.accent_first' | translate
```

`subdivisionOptions` / `soundOptions`: `p-selectbutton` with 4 options each (1/2/3/4 with note-duration icons; click/beep/wood/cowbell with `metronome_preset.sound.*` labels — no "silent" option here, basic mode's silent pulses come purely from `basicEveryPulse = false`).

### Fields component — Section 3b: Editor avanzado (`@if (formValue().mode === 'advanced')`)

```
div.advanced-editor
  div.pulse-grid [style.grid-template-columns]="'repeat(' + beatsPerBarCount() + ', minmax(0, 1fr))'"
    @for (beat of formValue().beats; track $index; let pulseIndex = $index)
      div.pulse-group
        p-selectbutton.pulse-subdivision-select
          [options]="subdivisionOptions"
          [ngModel]="beat.subdivisionCount"
          [ngModelOptions]="{ standalone: true }"
          (ngModelChange)="onResizePulse(pulseIndex, $event)"

        div.pulse-cells [style.grid-template-columns]="'repeat(' + beat.subdivisionCount + ', minmax(0, 1fr))'"
          @for (cell of beat.cells; track $index; let cellIndex = $index)
            button.grid-cell
              type="button"
              [class.grid-cell--readonly]="readonly"
              [ngClass]="'cell-' + cellKey(cell)"
              [disabled]="readonly"
              (click)="!readonly && onCycleCell(pulseIndex, cellIndex)"
              span.cell-icon: cellIcon(cell)

  div.pattern-legend
    @for (entry of soundLegend; track entry.key)
      span.legend-item
        span.cell-icon: entry.icon
        span: entry.labelKey | translate
```

`soundLegend`: the 9 `SOUND_CYCLE` entries with their icon + i18n label, same flat legend convention as `STROKE_LEGEND`.

### Fields component — Section 4: Rampa de tempo (optional, both modes)

```
div.field-check-row [class.field-check-row--disabled]="readonly"
  p-togglebutton [formControl]="ctrl('rampEnabled')" onLabel="..." offLabel="..."
  span: 'metronome_preset.ramp.enable' | translate

@if (formValue().rampEnabled) {
  div.ramp-section
    div.field
      label: 'metronome_preset.ramp.mode' | translate
      p-selectbutton [options]="rampModeOptions" [formControl]="ctrl('rampMode')"

    @if (formValue().rampMode === 'ceiling' || formValue().rampMode === 'floor') {
      div.field
        label for="field-ramp-offset": 'metronome_preset.ramp.offset_bpm' | translate: { mode: formValue().rampMode }
        p-inputnumber id="field-ramp-offset" [formControl]="ctrl('rampOffsetBpm')" [min]="1" [max]="200" suffix=" bpm"
    }

    @if (formValue().rampMode === 'manual') {
      div.fields-compact-row
        div.field
          label for="field-ramp-start": 'metronome_preset.ramp.start_bpm' | translate
          p-inputnumber id="field-ramp-start" [formControl]="ctrl('startBpm')" [min]="20" [max]="300" [step]="5" suffix=" bpm"
        div.field
          label for="field-ramp-max": 'metronome_preset.ramp.max_bpm' | translate
          p-inputnumber id="field-ramp-max" [formControl]="ctrl('maxBpm')" [min]="20" [max]="300" [step]="5" suffix=" bpm"
    }

    div.field
      label: 'metronome_preset.ramp.trigger' | translate
      p-selectbutton [options]="rampTriggerOptions" [formControl]="ctrl('rampTrigger')"

    div.fields-compact-row
      div.field
        label for="field-ramp-interval": (formValue().rampTrigger === 'bars' ? 'metronome_preset.ramp.interval_bars' : 'metronome_preset.ramp.interval_seconds') | translate
        p-inputnumber id="field-ramp-interval" [formControl]="ctrl('rampInterval')" [min]="1" [max]="60"
      div.field
        label for="field-ramp-increment": 'metronome_preset.ramp.increment_bpm' | translate
        p-inputnumber id="field-ramp-increment" [formControl]="ctrl('rampIncrementBpm')" [min]="1" [max]="50" suffix=" bpm"
}
```

### Mode-switch confirm dialog

```
p-confirmdialog
```

(shared `ConfirmationService`, message `metronome_preset.mode_switch_confirm`, see Interactions.)

## Interactions

- **`onModeChange(newMode)`**:
  - `'basic' → 'advanced'`: no data loss — `beats` (already representing the basic selection, kept in sync live, see below) becomes directly editable. No confirmation needed.
  - `'advanced' → 'basic'`: call `basicFromBeats(this.ctrl('beats').value)`.
    - If it returns a value (the current grid happens to already be basic-representable — e.g. the user never touched anything in advanced mode): apply it to the 4 basic controls silently, no dialog.
    - If it returns `null` (mixed subdivisions, non-uniform sound, or per-cell variation basic mode can't express): set `showModeSwitchConfirm.set(true)` and hold the mode change pending. On confirm: apply a best-effort approximation (`everyPulse` = whether any pulse after the first has a non-silent cell; `subdivisionCount` = pulse 0's `subdivisionCount`; `sound` = the most-frequent non-silent sound across all cells; `accentFirst` = whether pulse 0 cell 0 is accented) to the basic controls, regenerate `beats` from that approximation via `beatsFromBasic(...)`, then commit the mode switch. On cancel: revert `ctrl('mode')` back to `'advanced'`, dialog closes, grid untouched.
- **Basic-mode controls stay live-synced to `beats`**: any change to `basicEveryPulse`/`basicSubdivisionCount`/`basicSound`/`basicAccentFirst` (via a `valueChanges` subscription on each, only active while `mode === 'basic'`) immediately recomputes `ctrl('beats').setValue(beatsFromBasic(...))` — so `beats` is always the up-to-date canonical value ready to persist, regardless of which editor is currently active. This is what makes basic→advanced switching lossless with zero special-case code.
- **`timeSignature` changes**: a `valueChanges` subscription calls `ctrl('beats').setValue(resizeBar(ctrl('beats').value, newTimeSignature))` — preserves existing pulse content where pulse indices still exist, appends `defaultSubdivisionCounts`-based fresh pulses for any new ones. If currently in basic mode, this runs _before_ the basic→beats sync (basic controls are unaffected by time signature — `beatsFromBasic` already derives pulse count from `timeSignature` itself each time it runs).
- **`onCycleCell(pulseIndex, cellIndex)`** (advanced mode only): `ctrl('beats').setValue(cycleCell(ctrl('beats').value, pulseIndex, cellIndex))`, `touched.emit()`.
- **`onResizePulse(pulseIndex, newCount)`** (advanced mode only): `ctrl('beats').setValue(resizePulse(ctrl('beats').value, pulseIndex, newCount))`, `touched.emit()`.
- **Ramp field visibility**: purely template `@if`s reading `formValue().rampEnabled`/`rampMode`/`rampTrigger` — no side effects, no data clearing of hidden fields (so switching `rampMode` from `manual` back to `ceiling` and back doesn't lose the `startBpm`/`maxBpm` values the user already typed).
- **`navigateBack()`**: `router.navigate(['/metronome/presets'])`.
- **`onSave()`** (page): builds the payload from `form.getRawValue()` (all fields, `beats` already canonical regardless of `mode`), calls `metronomePresetService.create(payload)` or `.update(id, payload)`. On success: navigate to `/metronome/presets`. On error: `p-toast severity="error"`, `metronome_preset.save_error`.
- **Load** (page, edit/view): fetch by route `id`, `form.setValue({ ...preset fields... })`; if `preset.mode === 'basic'`, also call `basicFromBeats(preset.beats)` (guaranteed non-null for a preset that was itself saved in basic mode) to populate the 4 basic controls so reopening shows the same simple selection, not a raw grid. If `viewOnly`, `form.disable()` after setting values (same convention as `LibraryStrummingPatternFormPageComponent`).

## Layout

### Page structure

`app-form-page-shell` with `contentWidth="fluid"` owns outer padding/max-width. Inside, a single `p-card` (padding 24px) wraps the whole `app-metronome-preset-form` — sections stack with `gap: 24px`.

### Advanced grid

`.pulse-grid`: CSS grid, one column per pulse (`beatsPerBarCount()` columns), `gap: 12px`. Each `.pulse-group` is a flex column (`gap: 4px`): the subdivision selector on top, `.pulse-cells` (its own nested CSS grid, `subdivisionCount` columns, `gap: 2px`) below. A `2px solid var(--surface-border)` left border on `.pulse-group` (not individual cells) marks pulse boundaries, replacing `StrummingPatternFormComponent`'s per-cell `grid-cell--beat-start` (not needed here since pulses are already visually separated into distinct grid columns).

### Field layout

- **mobile (< 768px)**: all basic/ramp fields single column, full width.
- **desktop (≥ 768px)**: ramp's `startBpm`/`maxBpm` and `rampInterval`/`rampIncrementBpm` pairs use `.fields-compact-row` (2-column, `grid-template-columns: 1fr 1fr`) — same convention as the page-form template's default field grid.
- The advanced grid itself is never forced into the 2-column field grid — it's full-width within the card at all breakpoints (see Responsive).

## Responsive

| Element                          | Mobile (< 768px)                                                                                                                                                           | Desktop (≥ 768px)                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `.pulse-grid`                    | Horizontal scroll (`overflow-x: auto`) instead of shrinking columns — a 12/8 advanced preset (4 pulses × up to 4 cells) needs real per-cell tap targets, not squeezed ones | Fits normally, no scroll needed for typical signatures |
| Basic mode `p-selectbutton` rows | Wrap naturally (PrimeNG default), stack if needed                                                                                                                          | Single row                                             |
| Ramp `.fields-compact-row`       | `grid-template-columns: 1fr` (stacked)                                                                                                                                     | `1fr 1fr`                                              |
| Mode-switch confirm dialog       | Same `p-confirmdialog`, full-width on narrow viewports (PrimeNG default)                                                                                                   | Centered modal                                         |

## Loading state

Edit/view mode: `app-form-page-shell`'s own `[loading]`/`[loadError]` skeleton/error handling — this component implements no loading UI of its own (same as every other page-form spec using the shell).

## Empty states

N/A — there is no list/panel within this form that can be empty. A freshly-created preset's `beats[]` is never empty (initialized from `defaultSubdivisionCounts('4/4')` + all-silent cells the moment the form is constructed, before any user interaction).

## CSS classes (component-scoped)

```css
.basic-editor,
.advanced-editor,
.ramp-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-color-secondary);
}

.field-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-check-row--disabled {
  opacity: 0.6;
  pointer-events: none;
}

.fields-compact-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.pulse-grid {
  display: grid;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.pulse-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-left: 2px solid var(--surface-border);
  padding-left: 8px;
  min-width: 64px;
}

.pulse-cells {
  display: grid;
  gap: 2px;
}

.grid-cell {
  min-height: 48px;
  min-width: 40px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: var(--surface-ground);
}

.grid-cell:hover:not(.grid-cell--readonly) {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}

.grid-cell--readonly {
  cursor: default;
  opacity: 0.85;
}

.cell-icon {
  font-size: 16px;
  font-weight: bold;
}

.cell-silent .cell-icon {
  color: var(--text-color-secondary);
}
.cell-click .cell-icon,
.cell-click\! .cell-icon {
  color: var(--primary-color);
}
.cell-beep .cell-icon,
.cell-beep\! .cell-icon {
  color: var(--success-color);
}
.cell-wood .cell-icon,
.cell-wood\! .cell-icon {
  color: var(--warning-color);
}
.cell-cowbell .cell-icon,
.cell-cowbell\! .cell-icon {
  color: var(--danger-color, #e11d48);
}

.pattern-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8rem;
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .fields-compact-row {
    grid-template-columns: 1fr;
  }
}
```

## i18n keys

| Key                                        | Spanish                                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `metronome_preset.new_title`               | Nuevo preset de metrónomo                                                                       |
| `metronome_preset.field.name`              | Nombre                                                                                          |
| `metronome_preset.field.time_signature`    | Compás                                                                                          |
| `metronome_preset.field.mode`              | Modo de edición                                                                                 |
| `metronome_preset.mode.basic`              | Básico                                                                                          |
| `metronome_preset.mode.advanced`           | Avanzado                                                                                        |
| `metronome_preset.mode_switch_confirm`     | Al cambiar a modo básico se simplificará el patrón rítmico y puedes perder detalle. ¿Continuar? |
| `metronome_preset.basic.every_pulse`       | Qué pulsos suenan                                                                               |
| `metronome_preset.basic.every_pulse_all`   | Cada pulso                                                                                      |
| `metronome_preset.basic.every_pulse_first` | Solo el primero                                                                                 |
| `metronome_preset.basic.subdivision`       | Subdivisión                                                                                     |
| `metronome_preset.basic.sound`             | Sonido                                                                                          |
| `metronome_preset.basic.accent_first`      | Acentuar el primer pulso                                                                        |
| `metronome_preset.sound.click`             | Click                                                                                           |
| `metronome_preset.sound.beep`              | Beep                                                                                            |
| `metronome_preset.sound.wood`              | Wood block                                                                                      |
| `metronome_preset.sound.cowbell`           | Cowbell                                                                                         |
| `metronome_preset.subdivision.1`           | Negra                                                                                           |
| `metronome_preset.subdivision.2`           | Corchea                                                                                         |
| `metronome_preset.subdivision.3`           | Tresillo                                                                                        |
| `metronome_preset.subdivision.4`           | Semicorchea                                                                                     |
| `metronome_preset.legend.silent`           | Silencio                                                                                        |
| `metronome_preset.legend.click`            | Click                                                                                           |
| `metronome_preset.legend.click_accent`     | Click acentuado                                                                                 |
| `metronome_preset.legend.beep`             | Beep                                                                                            |
| `metronome_preset.legend.beep_accent`      | Beep acentuado                                                                                  |
| `metronome_preset.legend.wood`             | Wood block                                                                                      |
| `metronome_preset.legend.wood_accent`      | Wood block acentuado                                                                            |
| `metronome_preset.legend.cowbell`          | Cowbell                                                                                         |
| `metronome_preset.legend.cowbell_accent`   | Cowbell acentuado                                                                               |
| `metronome_preset.ramp.enable`             | Activar rampa de tempo                                                                          |
| `metronome_preset.ramp.mode`               | Modo de rampa                                                                                   |
| `metronome_preset.ramp.mode.ceiling`       | Techo                                                                                           |
| `metronome_preset.ramp.mode.floor`         | Suelo                                                                                           |
| `metronome_preset.ramp.mode.manual`        | Manual                                                                                          |
| `metronome_preset.ramp.offset_bpm`         | BPM por debajo/encima del objetivo                                                              |
| `metronome_preset.ramp.start_bpm`          | BPM inicial                                                                                     |
| `metronome_preset.ramp.max_bpm`            | BPM máximo                                                                                      |
| `metronome_preset.ramp.trigger`            | Disparador                                                                                      |
| `metronome_preset.ramp.trigger.bars`       | Cada N compases                                                                                 |
| `metronome_preset.ramp.trigger.time`       | Cada N segundos                                                                                 |
| `metronome_preset.ramp.interval_bars`      | Compases                                                                                        |
| `metronome_preset.ramp.interval_seconds`   | Segundos                                                                                        |
| `metronome_preset.ramp.increment_bpm`      | Incremento (bpm)                                                                                |
| `metronome_preset.save_error`              | Error al guardar el preset                                                                      |
| `metronome_preset.load_error`              | Error al cargar el preset                                                                       |

## Validation

- `{ key: 'validation.metronome_preset.name_required', fieldId: 'field-preset-name' }` — `name` empty.
- `{ key: 'validation.metronome_preset.ramp_offset_required', fieldId: 'field-ramp-offset' }` — `rampEnabled && (rampMode === 'ceiling' || rampMode === 'floor') && !rampOffsetBpm`.
- `{ key: 'validation.metronome_preset.ramp_manual_required', fieldId: 'field-ramp-start' }` — `rampEnabled && rampMode === 'manual' && (!startBpm || !maxBpm || startBpm >= maxBpm)`.
- `{ key: 'validation.metronome_preset.ramp_interval_required', fieldId: 'field-ramp-interval' }` — `rampEnabled && !rampInterval`.
- `{ key: 'validation.metronome_preset.ramp_increment_required', fieldId: 'field-ramp-increment' }` — `rampEnabled && !rampIncrementBpm`.
