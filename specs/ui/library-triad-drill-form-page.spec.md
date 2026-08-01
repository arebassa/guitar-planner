# LibraryTriadDrillFormPage

## Metadata

- **Type**: page (contains a reusable child component)
- **Page selector**: `app-library-triad-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-triad-drill-form-page.component.ts`
- **Form selector**: `app-triad-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/triad-drill-form.component.ts`
- **Route (create)**: `/library/triad-drills/new`
- **Route (edit)**: `/library/triad-drills/:id/edit`
- **Route (view, read-only)**: same page component, `route.data.viewOnly = true` sets `readOnly` on the child form

## Purpose

Create/edit form for a `TriadDrill` — reference scale, degrees to practice, string sets, inversion strategy, fret window, and tempo. Same "child form owns its own Guardar/Cancelar row, no shell save button" pattern as `degrees-drill-form` (contrast with `library-triad-shape-drill-form-page`, which follows the _other_ established pattern — child emits `(formChange)`, page owns Guardar — matching whichever of the two existing form conventions each drill type's own closest sibling already uses: `TriadShapeDrill` mirrors `FretboardDrill`'s convention, `TriadDrill` mirrors `DegreesDrill`'s).

`inversionMode` in **this issue's scope offers only 2 options** (`fixed`, `all_three`) — `closest` (voice leading) is added by a follow-up issue that implements the actual distance calculation; until then, offering the option in the UI would let a drill be saved with a mode nothing computes correctly.

---

## Page component (`app-library-triad-drill-form-page`)

### State

```ts
drillId = signal<string | null>(null)
drill = signal<TriadDrill | null>(null)
saving = signal(false)
loading = signal(false)
loadError = signal(false)
viewOnly = signal(false) // set from route.data.viewOnly in ngOnInit
triadDrillService = inject(TriadDrillService)
router = inject(Router)
route = inject(ActivatedRoute)
messageService = inject(MessageService)
t = inject(TranslateService)
```

### Template (page)

Uses `app-form-page-shell`. No shell-level Guardar button — `showSaveButton` stays at its default `false`, the projected `app-triad-drill-form` renders its own Guardar/Cancelar row.

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.triad_drill.view_title'
              : drillId() ? 'library.triad_drill.edit_title'
              : 'library.triad_drill.new_title'
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="library.triad_drill.load_error"
  largeSkeletonHeight="160px"
  (back): navigateBack()

  ng-template formPageShellContent
    app-triad-drill-form
      [initialValue]: drill()
      [saving]: saving()
      [readOnly]: viewOnly()
      (formSaved): onSaved($event)
      (cancelled): navigateBack()
```

### Interactions (page)

- **ngOnInit()**: `viewOnly.set(!!route.snapshot.data['viewOnly'])`. Reads `:id` from the route. If present: `loading.set(true)`, `TriadDrillService.getById(id)` → `drill.set(result)`, `drillId.set(id)`, `loading.set(false)`. On error: `loadError.set(true)`, `loading.set(false)`. If no id: nothing (create mode).
- **onSaved(value: TriadDrillFormValue)**: if `viewOnly()` return (defensive no-op). `saving.set(true)`. If `drillId()`: `TriadDrillService.update(drillId(), value)`. Else: `TriadDrillService.create(value)`. On success: `router.navigate(['/library/triad-drills'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('library.triad_drill.save_error') })`. `saving.set(false)`.
- **navigateBack()**: `router.navigate(['/library/triad-drills'])`.

---

## Form component (`app-triad-drill-form`)

Reusable — same convention as `app-degrees-drill-form`.

### Inputs / Outputs

```ts
@Input() initialValue: TriadDrill | null = null
@Input() saving: boolean = false
@Input() readOnly: boolean = false
@Output() formSaved = new EventEmitter<TriadDrillFormValue>()
@Output() cancelled = new EventEmitter<void>()

interface TriadDrillFormValue {
  name:            string
  scaleId:         string
  selectedDegrees: number[]              // 0-based indices into Scale.scaleType.intervals
  stringSets:      TriadStringSet[]      // at least 1
  inversionMode:   'fixed' | 'all_three' // 'closest' added in a follow-up issue
  inversion:       'root' | 'first' | 'second' | null  // required when inversionMode === 'fixed', null otherwise
  fretFrom:        number
  fretTo:          number
  advanceMode:     'bpm' | 'manual'
  beatsPerChord:   number
}
```

`DegreeInfo` (0-based `index`, `roman`, `quality`) and `deriveScaleDegrees(scale)` are reused unchanged from `degrees-drill-form.spec.md` — same derivation, same component-external pure function in `frontend/src/app/domain/scale.ts`.

### State (form component)

```ts
form = new FormGroup({
  name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(1)] }),
  fretFrom: new FormControl(0, { nonNullable: true }),
  fretTo: new FormControl(12, { nonNullable: true }),
  beatsPerChord: new FormControl(4, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
})

selectedScaleId = signal<string | null>(null)
selectedDegrees = signal<number[]>([])
selectedStringSets = signal<TriadStringSet[]>([])   // empty until touched; see field below
inversionMode = signal<'fixed' | 'all_three'>('fixed')
inversion = signal<'root' | 'first' | 'second'>('root')  // only meaningful while inversionMode() === 'fixed'
advanceMode = signal<'bpm' | 'manual'>('bpm')
isTouched = signal(false)

scalesLoading = signal(true)
availableScales = signal<Scale[]>([])

allStringSets: TriadStringSet[] = ['6-5-4', '5-4-3', '4-3-2', '3-2-1']

selectedScale = computed<Scale | null>(() => availableScales().find((s) => s.id === selectedScaleId()) ?? null)
availableDegrees = computed<DegreeInfo[]>(() => selectedScale() ? deriveScaleDegrees(selectedScale()!) : [])
noDegreeSelected = computed(() => selectedDegrees().length === 0)
noScaleSelected = computed(() => selectedScaleId() === null)
noStringSetSelected = computed(() => selectedStringSets().length === 0)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const items: ValidationItem[] = []
  const v = form.getRawValue()
  if (!v.name.trim()) items.push({ key: 'validation.triad_drill.name_required', fieldId: 'drill-name' })
  if (!selectedScaleId()) items.push({ key: 'validation.triad_drill.scale_required', fieldId: 'drill-scale' })
  if (noDegreeSelected()) items.push({ key: 'validation.triad_drill.degrees_required', fieldId: '' })
  if (noStringSetSelected()) items.push({ key: 'validation.triad_drill.string_sets_required', fieldId: '' })
  if (v.fretTo <= v.fretFrom) items.push({ key: 'validation.triad_drill.fret_range', fieldId: 'drill-fret-from' })
  if (advanceMode() === 'bpm' && v.beatsPerChord < 1) items.push({ key: 'validation.triad_drill.beats_per_chord', fieldId: 'drill-beats-per-chord' })
  return items
})

canSave = computed(() =>
  form.valid && !!selectedScaleId() && !noDegreeSelected() && !noStringSetSelected()
)

advanceModeOptions = [
  { value: 'bpm', label: t.instant('library.triad_drill.field.advance_bpm') },
  { value: 'manual', label: t.instant('library.triad_drill.field.advance_manual') },
]

inversionModeOptions = [
  { value: 'fixed', label: t.instant('library.triad_drill.field.inversion_mode_fixed') },
  { value: 'all_three', label: t.instant('library.triad_drill.field.inversion_mode_all_three') },
]
// 'closest' entry added here in the follow-up issue — do not add it now, its
// backend computation doesn't exist yet (see Purpose).

inversionOptions = [
  { value: 'root', label: t.instant('library.triad_shape.inversion.root') },
  { value: 'first', label: t.instant('library.triad_shape.inversion.first') },
  { value: 'second', label: t.instant('library.triad_shape.inversion.second') },
]

scaleService = inject(ScaleService)
t = inject(TranslateService)
```

Unlike `advanceModeOptions`' hardcoded-literal `label`s in `degrees-drill-form`, this form's `inversionModeOptions`/`inversionOptions` **do** go through `TranslateService` (`t.instant(...)`) — `inversionOptions` reuses `library.triad_shape.inversion.*`, the same keys already established for `library-triad-shapes-page`, and `inversionModeOptions` gets its own new `library.triad_drill.field.inversion_mode_*` keys (see i18n table). `advanceModeOptions` itself keeps `degrees-drill-form`'s exact convention (`t.instant('library.triad_drill.field.advance_bpm')`, mirroring `library.degrees_drill.field.advance_bpm` 1:1 under this type's own namespace).

### Template (form component)

```
div.triad-drill-form [formGroup]="form"

  // ── Name ──────────────────────────────────────────────
  div.form-field
    label.form-label for="drill-name" → 'library.triad_drill.field.name' | translate
    input pInputText id="drill-name" formControlName="name" style="width:100%"
      [placeholder]: 'library.triad_drill.field.name_placeholder' | translate
      (blur): isTouched.set(true)

  // ── Scale ─────────────────────────────────────────────
  div.form-field
    label.form-label for="drill-scale" → 'library.triad_drill.field.scale' | translate
    @if (scalesLoading()) {
      p-skeleton height="40px"
    } @else {
      p-select id="drill-scale"
        [options]: availableScales()
        [(ngModel)]: selectedScaleId
        [ngModelOptions]: { standalone: true }
        optionLabel="name" optionValue="id"
        [filter] filterBy="name"
        [placeholder]: 'library.triad_drill.field.scale_placeholder' | translate
        [showClear]
        styleClass="w-full"
        (onChange): onScaleChange($event.value)
    }
    @if (isTouched() && !selectedScaleId()) {
      span.error-text → 'validation.triad_drill.scale_required' | translate
    }

  // ── Degrees ───────────────────────────────────────────
  div.form-field
    label.form-label → 'library.triad_drill.field.degrees' | translate
    @if (!selectedScale()) {
      p.help-text → 'library.triad_drill.field.degrees_hint' | translate
    } @else {
      div.toggle-group
        @for (degree of availableDegrees(); track degree.index) {
          span.toggle-chip
            [class.active]: selectedDegrees().includes(degree.index)
            [class.major]: degree.quality === 'major'
            [class.minor]: degree.quality === 'minor'
            [class.diminished]: degree.quality === 'diminished'
            (click): toggleDegree(degree.index)
            → degree.roman
        }
      div.shortcut-row
        p-button size="small" severity="secondary" [outlined]
          [label]: 'library.triad_drill.field.select_all' | translate
          (onClick): selectAllDegrees()
        p-button size="small" severity="secondary" [outlined]
          [label]: 'library.triad_drill.field.select_primary' | translate
          (onClick): selectPrimaryDegrees()
    }
    @if (noDegreeSelected() && isTouched() && selectedScale()) {
      span.error-text → 'validation.triad_drill.degrees_required' | translate
    }

  // ── String sets ───────────────────────────────────────
  div.form-field
    label.form-label → 'library.triad_drill.field.string_sets' | translate
    div.toggle-group
      @for (stringSet of allStringSets; track stringSet) {
        span.toggle-chip
          [class.active]: selectedStringSets().includes(stringSet)
          (click): toggleStringSet(stringSet)
          → ('library.triad_shape.string_set.' + stringSet) | translate
      }
    @if (noStringSetSelected() && isTouched()) {
      span.error-text → 'validation.triad_drill.string_sets_required' | translate
    }

  // ── Fret window ───────────────────────────────────────
  div.form-row
    div.form-field
      label.form-label for="drill-fret-from" → 'library.triad_drill.field.fret_from' | translate
      p-inputnumber inputId="drill-fret-from" formControlName="fretFrom" [min]="0" [max]="21"
        [showButtons] buttonLayout="horizontal" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    div.form-field
      label.form-label for="drill-fret-to" → 'library.triad_drill.field.fret_to' | translate
      p-inputnumber inputId="drill-fret-to" formControlName="fretTo" [min]="1" [max]="22"
        [showButtons] buttonLayout="horizontal" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
  @if (isTouched() && form.controls.fretTo.value <= form.controls.fretFrom.value) {
    span.error-text → 'validation.triad_drill.fret_range' | translate
  }

  // ── Inversion strategy ────────────────────────────────
  div.form-field
    label.form-label → 'library.triad_drill.field.inversion_mode' | translate
    p-selectbutton [options]="inversionModeOptions" optionLabel="label" optionValue="value"
      [ngModel]="inversionMode()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
      (onChange): setInversionMode($event.value)

    @if (inversionMode() === 'fixed') {
      div.form-field.conditional-input
        label.form-label → 'library.triad_drill.field.inversion' | translate
        p-selectbutton [options]="inversionOptions" optionLabel="label" optionValue="value"
          [ngModel]="inversion()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
          (onChange): inversion.set($event.value); isTouched.set(true)
    }

  // ── Advance mode ──────────────────────────────────────
  div.form-field
    label.form-label → 'library.triad_drill.field.advance_mode' | translate
    p-selectbutton [options]="advanceModeOptions" optionLabel="label" optionValue="value"
      [ngModel]="advanceMode()" [ngModelOptions]="{standalone:true}"
      (onChange): setAdvanceMode($event.value)

    @if (advanceMode() === 'bpm') {
      div.form-field.conditional-input
        label.form-label for="drill-beats-per-chord" → 'library.triad_drill.field.beats_per_chord' | translate
        p-inputnumber inputId="drill-beats-per-chord" formControlName="beatsPerChord" [min]="1" [max]="16"
          [showButtons] buttonLayout="horizontal" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
          suffix=" tiempos"
        p.help-text → 'library.triad_drill.field.beats_hint' | translate
    }

  // ── Validation and actions ────────────────────────────
  app-validation-summary
    [items]: pendingValidations()
    [visible]: isTouched() && !canSave()

  div.form-actions
    p-button severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): cancelled.emit()
    span [pTooltip]: pendingValidations()[0]?.key | translate  tooltipPosition="top"
      p-button
        [label]: 'action.save' | translate
        [loading]: saving
        [disabled]: !canSave()
        (onClick): onSave()
```

### Interactions (form component)

- **ngOnInit()**: `loadScales()` always. If `initialValue` not null (edit): waits for scales to load, then `fillFromDrill(initialValue)`.
- **loadScales()**: `scalesLoading.set(true)`. `ScaleService.getAll()` → `availableScales.set(result)`. If edit mode and `initialValue` has `scaleId`: `selectedScaleId.set(initialValue.scaleId)`, regenerates `availableDegrees`, then `selectedDegrees.set(initialValue.selectedDegrees)`. `scalesLoading.set(false)` (finally).
- **fillFromDrill(drill)**: `form.patchValue({ name: drill.name, fretFrom: drill.fretFrom, fretTo: drill.fretTo, beatsPerChord: drill.beatsPerChord })`. `selectedScaleId.set(drill.scaleId)`. `advanceMode.set(drill.advanceMode)`. `selectedDegrees.set([...drill.selectedDegrees])`. `selectedStringSets.set([...drill.stringSets])`. `inversionMode.set(drill.inversionMode)`. `inversion.set(drill.inversion ?? 'root')`. If `advanceMode === 'manual'`: clears `beatsPerChord`'s validators (same as `degrees-drill-form`).
- **onScaleChange(scaleId)**: `selectedScaleId.set(scaleId)`. `selectedDegrees.set([])`. If `scaleId` not null: `selectedDegrees.set(availableDegrees().map(d => d.index))` (select all by default). `isTouched.set(true)`.
- **toggleDegree(index)**: if already in `selectedDegrees()` and length > 1 → remove. If already in and only 1 left → no-op (minimum 1 degree). If not in → add. `isTouched.set(true)`.
- **selectAllDegrees()**: `selectedDegrees.set(availableDegrees().map(d => d.index))`. `isTouched.set(true)`.
- **selectPrimaryDegrees()**: same as `degrees-drill-form`'s own — selects the major-quality degrees of the primary tonal group (I, IV, V, up to 3); falls back to all if none are `major`. `isTouched.set(true)`.
- **toggleStringSet(stringSet)**: if `readOnly` return. Adds/removes from `selectedStringSets()`. `isTouched.set(true)`.
- **setInversionMode(mode)**: if `readOnly` return. `inversionMode.set(mode)`. `isTouched.set(true)`.
- **setAdvanceMode(mode)**: `advanceMode.set(mode)`. If `manual`: clears `beatsPerChord`'s validators, `updateValueAndValidity()`. If `bpm`: sets `[Validators.required, Validators.min(1)]`, `updateValueAndValidity()`.
- **onSave()**: `isTouched.set(true)`. If `!canSave()` return. Builds:
  ```ts
  {
    name: form.controls.name.value.trim(),
    scaleId: selectedScaleId()!,
    selectedDegrees: selectedDegrees(),
    stringSets: selectedStringSets(),
    inversionMode: inversionMode(),
    inversion: inversionMode() === 'fixed' ? inversion() : null,
    fretFrom: form.controls.fretFrom.value,
    fretTo: form.controls.fretTo.value,
    advanceMode: advanceMode(),
    beatsPerChord: form.controls.beatsPerChord.value,
  }
  ```
  `formSaved.emit(value)`.

---

## Layout

### Page

Single column. `max-width: 640px; margin: 0 auto; padding: 0 0 48px 0` (same as `degrees-drill-form`, `contentWidth` unspecified on the shell → defaults to `narrow`, 640px).

### Form

`display: flex; flex-direction: column; gap: 20px; padding: 24px`. Fret window row: `.form-row` — `display: flex; gap: 16px; align-items: flex-start` (same as `library-triad-shape-drill-form-page`'s own fret window row). `.shortcut-row`: `display: flex; gap: 8px; margin-top: 4px`. `.form-actions`: `display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; padding-top: 16px; border-top: 1px solid var(--surface-border)`.

## Responsive

| Element             | Mobile (< 768px)                                             | Desktop (≥ 768px)                                |
| ------------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| `.page-content`     | `padding: 0 0 32px`                                          | `max-width: 640px; padding: 0 0 48px`            |
| `.triad-drill-form` | `padding: 16px`                                              | `padding: 24px`                                  |
| `.form-actions`     | `flex-direction: column-reverse; align-items: stretch`       | `flex-direction: row; justify-content: flex-end` |
| `.toggle-group`     | `flex-wrap: wrap`                                            | `flex-wrap: wrap`                                |
| `.form-row`         | inherits PrimeNG's natural flex-wrap, no explicit stack rule | `flex-direction: row`                            |
| `p-selectbutton`    | `width: 100%`                                                | `width: auto`                                    |
| `.shortcut-row`     | `flex-wrap: wrap`                                            | `flex-direction: row`                            |

## Loading state

Edit mode: while `loading()` is true, `app-form-page-shell` shows its built-in skeleton (`largeSkeletonHeight="160px"`). If `loadError()` is true, the shell shows `p-message severity="error"` with `'library.triad_drill.load_error'`. Neither is this page's own responsibility — implemented once inside the shell.

While the scale list loads (`scalesLoading()`, inside the form component): `p-skeleton height="40px"` in place of the scale `p-select`.

## Empty states

- **No scales available**: the `p-select` stays empty with the placeholder. Visible help text below: `p.help-text → 'library.triad_drill.field.no_scales' | translate`.
- **No scale selected**: the degrees section shows `p.help-text → 'library.triad_drill.field.degrees_hint' | translate` instead of the toggle-group.

## CSS classes (component-scoped — `triad-drill-form.component.ts`)

Identical to `degrees-drill-form`'s own CSS (`.form-field`, `.form-label`, `.toggle-group`, `.toggle-chip` including the `.minor`/`.diminished` quality-tint variants, `.shortcut-row`, `.conditional-input`, `.help-text`, `.error-text`, `.form-actions`, same mobile overrides), plus the `.form-row` rule already defined in `library-triad-shape-drill-form-page.spec.md`:

```css
.triad-drill-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.form-row {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.form-row .form-field {
  flex: 1;
}

@media (max-width: 767px) {
  .triad-drill-form {
    padding: 16px;
  }
}
```

The remaining classes (`.form-field`, `.form-label`, `.toggle-group`, `.toggle-chip`, `.toggle-chip.active`, `.toggle-chip.minor:not(.active)`, `.toggle-chip.diminished:not(.active)`, `.shortcut-row`, `.conditional-input`, `.help-text`, `.error-text`, `.form-actions` and its mobile override) are reused verbatim from `degrees-drill-form.spec.md` — see that file for the full definitions.

The page (`library-triad-drill-form-page.component.ts`) defines no CSS of its own.

## i18n keys

| Key                                                  | Spanish                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `library.triad_drill.new_title`                      | Nueva progresión de tríadas                                             |
| `library.triad_drill.edit_title`                     | Editar progresión de tríadas                                            |
| `library.triad_drill.view_title`                     | Ver progresión de tríadas                                               |
| `library.triad_drill.load_error`                     | Error al cargar la progresión                                           |
| `library.triad_drill.save_error`                     | Error al guardar la progresión                                          |
| `library.triad_drill.field.name`                     | Nombre                                                                  |
| `library.triad_drill.field.name_placeholder`         | Ej: Tríadas diatónicas de Sol mayor                                     |
| `library.triad_drill.field.scale`                    | Escala                                                                  |
| `library.triad_drill.field.scale_placeholder`        | Selecciona una escala                                                   |
| `library.triad_drill.field.no_scales`                | No hay escalas en la biblioteca. Crea una desde /library/scales.        |
| `library.triad_drill.field.degrees`                  | Grados a practicar                                                      |
| `library.triad_drill.field.degrees_hint`             | Selecciona primero una escala para ver los grados disponibles.          |
| `library.triad_drill.field.select_all`               | Todos                                                                   |
| `library.triad_drill.field.select_primary`           | I IV V                                                                  |
| `library.triad_drill.field.string_sets`              | Juegos de cuerdas                                                       |
| `library.triad_drill.field.fret_from`                | Traste inicial                                                          |
| `library.triad_drill.field.fret_to`                  | Traste final                                                            |
| `library.triad_drill.field.inversion_mode`           | Estrategia de inversión                                                 |
| `library.triad_drill.field.inversion_mode_fixed`     | Inversión fija                                                          |
| `library.triad_drill.field.inversion_mode_all_three` | Las 3 inversiones                                                       |
| `library.triad_drill.field.inversion`                | Inversión                                                               |
| `library.triad_drill.field.advance_mode`             | Modo de avance                                                          |
| `library.triad_drill.field.advance_bpm`              | BPM                                                                     |
| `library.triad_drill.field.advance_manual`           | Manual                                                                  |
| `library.triad_drill.field.beats_per_chord`          | Tiempos por acorde                                                      |
| `library.triad_drill.field.beats_hint`               | Usa el BPM del ejercicio. A 60 BPM con 4 tiempos, cada acorde dura 4 s. |
| `validation.triad_drill.name_required`               | El nombre es obligatorio                                                |
| `validation.triad_drill.scale_required`              | Selecciona una escala                                                   |
| `validation.triad_drill.degrees_required`            | Selecciona al menos un grado                                            |
| `validation.triad_drill.string_sets_required`        | Selecciona al menos un juego de cuerdas                                 |
| `validation.triad_drill.fret_range`                  | El traste final debe ser mayor que el inicial                           |
| `validation.triad_drill.beats_per_chord`             | El mínimo de tiempos por acorde es 1                                    |
| `action.save`                                        | Guardar                                                                 |
| `action.cancel`                                      | Cancelar                                                                |
| `action.back`                                        | Volver                                                                  |

Reused unchanged: `library.triad_shape.inversion.*` (3 keys, for `inversionOptions`), `library.triad_shape.string_set.*` (4 keys, for the string-set toggle-group).

`library.triad_drill.field.inversion_mode_closest` is intentionally not listed yet — see Purpose.

## Validation

Items for `<app-validation-summary>`. Visible when `isTouched() && !canSave()`:

| Key                                           | fieldId                 | Condition                                                        |
| --------------------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| `validation.triad_drill.name_required`        | `drill-name`            | `form.controls.name.invalid`                                     |
| `validation.triad_drill.scale_required`       | `drill-scale`           | `!selectedScaleId()`                                             |
| `validation.triad_drill.degrees_required`     | —                       | `noDegreeSelected() && !!selectedScale()`                        |
| `validation.triad_drill.string_sets_required` | —                       | `noStringSetSelected()`                                          |
| `validation.triad_drill.fret_range`           | `drill-fret-from`       | `form.controls.fretTo.value <= form.controls.fretFrom.value`     |
| `validation.triad_drill.beats_per_chord`      | `drill-beats-per-chord` | `advanceMode() === 'bpm' && form.controls.beatsPerChord.invalid` |

Guardar stays disabled while `!canSave()`. Degree/string-set errors are also shown inline under their own toggle-groups (see template).
