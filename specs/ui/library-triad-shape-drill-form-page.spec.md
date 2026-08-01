# LibraryTriadShapeDrillFormPage

## Metadata

- **Type**: page (contains a reusable child component)
- **Page selector**: `app-library-triad-shape-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-triad-shape-drill-form-page.component.ts`
- **Form selector**: `app-triad-shape-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/triad-shape-drill-form.component.ts`
- **Route (create)**: `/library/triad-shape-drills/new`
- **Route (edit)**: `/library/triad-shape-drills/:id/edit`
- **Route (view, read-only)**: `/library/triad-shape-drills/:id`, `route.data.viewOnly = true` sets `readOnly` on the child form

## Purpose

Create/edit form for a `TriadShapeDrill` — configures the filtered pool (roots, qualities, string sets, inversions, fret window) and timer mode that `triad_shapes` Exercises draw random triads from. Same "child form emits `(formChange)`, page owns Guardar" pattern as `library-fretboard-drill-form-page` — no `noteCount`/`answerMode`/`onWrongAnswer` fields, since `triad_shapes` execution is always open-ended and never presents a click-to-answer quiz (ADR-0070).

## State (page component `app-library-triad-shape-drill-form-page`)

```ts
router = inject(Router)
route = inject(ActivatedRoute)
service = inject(TriadShapeDrillService)
messageService = inject(MessageService)
t = inject(TranslateService)

drill = signal<TriadShapeDrill | null>(null) // null on create; loaded on edit/view
isEditMode = computed(() => drill() !== null)
loaded = signal(false) // true once the load attempt (success or failure) has finished
formValue = signal<TriadShapeDrillFormValue | null>(null) // last value emitted by the child form; null = invalid
viewOnly = signal(false) // set from route.data.viewOnly in ngOnInit
```

## State (form component `app-triad-shape-drill-form`)

```ts
@Input() drill: TriadShapeDrill | null = null
@Input() readOnly = false
@Output() formChange = new EventEmitter<TriadShapeDrillFormValue | null>()

allRoots: ChromaticNote[] = CHROMATIC_NOTES        // ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
allQualities: TriadQuality[] = ['major', 'minor', 'diminished', 'augmented']
allStringSets: TriadStringSet[] = ['6-5-4', '5-4-3', '4-3-2', '3-2-1']
allInversions: TriadInversion[] = ['root', 'first', 'second']

selectedRoots = signal<ChromaticNote[]>([...CHROMATIC_NOTES])       // all 12 pre-selected
selectedQualities = signal<TriadQuality[]>([...allQualities])       // all 4 pre-selected
selectedStringSets = signal<TriadStringSet[]>([...allStringSets])   // all 4 pre-selected
selectedInversions = signal<TriadInversion[]>([...allInversions])   // all 3 pre-selected
timerMode = signal<'free' | 'countdown' | 'metronome'>('free')

form = new FormGroup({
  name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  fretFrom: new FormControl(0, { nonNullable: true }),
  fretTo: new FormControl(12, { nonNullable: true }),
  timerSeconds: new FormControl(60, { nonNullable: true }),
  timerBpm: new FormControl(80, { nonNullable: true }),
})

isValid = computed(() =>
  !!form.controls.name.value?.trim() &&
  selectedRoots().length > 0 &&
  selectedQualities().length > 0 &&
  selectedStringSets().length > 0 &&
  selectedInversions().length > 0 &&
  form.controls.fretTo.value > form.controls.fretFrom.value
)

timerModeOptions = [
  { label: 'Libre', value: 'free' },
  { label: 'Cuenta atrás', value: 'countdown' },
  { label: 'Metrónomo', value: 'metronome' },
]
```

Deliberate note, same convention as `library-fretboard-drill-form-page.spec.md`: `timerModeOptions`' `label`s are literal Spanish strings fixed in the component, not i18n keys — matches the existing `FretboardDrillForm`/`SweepDrillForm` precedent exactly, do not invent a translation for them.

## Constants

```typescript
import { CHROMATIC_NOTES } from '../../domain/fretboard-drill' // reused, same 12-note constant FretboardDrill already uses — no new constant defined for this form
```

Quality/string-set/inversion chip labels are **not** literals like the timer options — they reuse the i18n keys already defined for `library-triad-shapes-page` (`library.triad_shape.quality.*`, `library.triad_shape.string_set.*`, `library.triad_shape.inversion.*`), since both pages describe the exact same 4/4/3 fixed vocabularies and duplicating the strings under a second key would drift.

## Template

### Page shell (page component)

Uses `app-form-page-shell`, `contentWidth="fluid"`, same manual-Guardar-in-header pattern as `library-fretboard-drill-form-page` (no `showSaveButton`/`canSave`/`validationItems`, no `<app-validation-summary>`).

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.triad_shape_drill.view_title' : 'library.triad_shape_drill.new'
  [titleText]: isEditMode() ? (drill()?.name ?? '') : null
  [loading]: !loaded()
  contentWidth="fluid"
  (back): navigateBack()

  @if (!viewOnly()) {
    p-button header-actions
      [label]: 'action.save' | translate
      [disabled]: !formValue()
      (onClick): onSave()
  }

  ng-template formPageShellContent
    p-card
      app-triad-shape-drill-form
        [drill]: drill()
        [readOnly]: viewOnly()
        (formChange): onFormChange($event)
```

### Form component (`app-triad-shape-drill-form`) — single flat template, no section cards

```
div [formGroup]="form"

  div.form-field
    label.form-label for="drill-name" → 'library.triad_shape_drill.field.name' | translate
    input pInputText id="drill-name" formControlName="name" style="width:100%"

  // Fret window
  div.form-row
    div.form-field
      label.form-label → 'library.triad_shape_drill.field.fret_from' | translate
      p-inputnumber formControlName="fretFrom" [min]="0" [max]="21" [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    div.form-field
      label.form-label → 'library.triad_shape_drill.field.fret_to' | translate
      p-inputnumber formControlName="fretTo" [min]="1" [max]="22" [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"

  // Roots — chips for each chromatic note
  div.form-field
    label.form-label → 'library.triad_shape_drill.field.roots' | translate
    div.toggle-group
      @for (root of allRoots; track root) {
        span.toggle-chip
          [class.active]: selectedRoots().includes(root)
          (click): toggleRoot(root)
          → root
      }
    div.shortcut-row
      p-button size="small" severity="secondary" [outlined] [disabled]="readOnly"
        [label]: 'library.triad_shape_drill.field.all_roots' | translate
        (onClick): setAllRoots()

  // Qualities — chips
  div.form-field
    label.form-label → 'library.triad_shape_drill.field.qualities' | translate
    div.toggle-group
      @for (quality of allQualities; track quality) {
        span.toggle-chip
          [class.active]: selectedQualities().includes(quality)
          (click): toggleQuality(quality)
          → ('library.triad_shape.quality.' + quality) | translate
      }

  // String sets — chips
  div.form-field
    label.form-label → 'library.triad_shape_drill.field.string_sets' | translate
    div.toggle-group
      @for (stringSet of allStringSets; track stringSet) {
        span.toggle-chip
          [class.active]: selectedStringSets().includes(stringSet)
          (click): toggleStringSet(stringSet)
          → ('library.triad_shape.string_set.' + stringSet) | translate
      }

  // Inversions — chips
  div.form-field
    label.form-label → 'library.triad_shape_drill.field.inversions' | translate
    div.toggle-group
      @for (inversion of allInversions; track inversion) {
        span.toggle-chip
          [class.active]: selectedInversions().includes(inversion)
          (click): toggleInversion(inversion)
          → ('library.triad_shape.inversion.' + inversion) | translate
      }

  // Timer mode
  div.form-field
    label.form-label → 'library.triad_shape_drill.field.timer_mode' | translate
    p-selectbutton [options]="timerModeOptions" optionLabel="label" optionValue="value"
      [ngModel]="timerMode()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
      (onChange): setTimerMode($event.value)
    @if (timerMode() === 'countdown') {
      div.form-field.conditional-input
        label.form-label → 'library.triad_shape_drill.field.countdown_seconds' | translate
        p-inputnumber formControlName="timerSeconds" [min]="5" [max]="3600" [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    }
    @if (timerMode() === 'metronome') {
      div.form-field.conditional-input
        label.form-label → 'library.triad_shape_drill.field.metronome_bpm' | translate
        p-inputnumber formControlName="timerBpm" [min]="20" [max]="400" [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    }
```

No Guardar/Cancelar buttons or validation summary inside this component — they live on the page (see above).

## Interactions

### Page component

- **ngOnInit()**:
  - `viewOnly.set(!!route.snapshot.data['viewOnly'])`.
  - Reads `:id` from the route. If present: `try { drill.set(await service.getById(id)) } catch { messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('library.triad_shape_drill.load_error') }) }`.
  - `loaded.set(true)` (always, success or failure).
- **onFormChange(value)**: `formValue.set(value)`.
- **onSave()**: if `viewOnly()` return. `const value = formValue(); if (!value) return`. Edit mode: `service.update(drill()!.id, value)`. Create mode: `service.create(value)`. On success: `router.navigate(['/library/triad-shape-drills'])`. On error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('library.triad_shape_drill.save_error') })`.
- **navigateBack()**: `router.navigate(['/library/triad-shape-drills'])`.

### Form component

- **ngOnInit()**: if `drill` not null, `populateFrom(drill)`. If `readOnly`, `form.disable({ emitEvent: false })`. Subscribes to `form.valueChanges` → `emitChange()`.
- **ngOnChanges(changes)**: if `@Input() drill` changes and is not null, re-runs `populateFrom(drill)` and, if `readOnly`, disables the form again.
- **populateFrom(drill)**: fills `form` (name/fretFrom/fretTo/timerSeconds or timerBpm) and the signals (`selectedRoots`, `selectedQualities`, `selectedStringSets`, `selectedInversions`, `timerMode`) from the loaded drill.
- **toggleRoot(root)** / **toggleQuality(quality)** / **toggleStringSet(stringSet)** / **toggleInversion(inversion)**: if `readOnly` return. Adds or removes from the matching array; calls `emitChange()`.
- **setAllRoots()**: `selectedRoots.set([...CHROMATIC_NOTES])`; `emitChange()`. No-op if `readOnly`. (No equivalent shortcut for qualities/string sets/inversions — their sets are small enough, 4/4/3, that a "select all" button adds little over clicking each chip directly; `allRoots` alone gets one because 12 is comparatively many, same reasoning `FretboardDrillForm`'s `setAllNotes()` already established.)
- **setTimerMode(mode)**: if `readOnly` return. `timerMode.set(mode)`; `emitChange()`.
- **getValue(): TriadShapeDrillFormValue | null**: if `!isValid()` return `null`. Otherwise builds the full `TriadShapeDrillFormValue`, including `timer` (`{ mode: 'countdown', seconds }` / `{ mode: 'metronome', bpm }` / `{ mode: 'free' }` per `timerMode()`), `roots: selectedRoots()`, `qualities: selectedQualities()`, `stringSets: selectedStringSets()`, `inversions: selectedInversions()`.
- **emitChange()**: `formChange.emit(this.getValue())` — called after every relevant change (`form.valueChanges`, the 4 toggle methods, `setAllRoots`, `setTimerMode`).

## Layout

`p-card` with no `header`, wrapping the form — the shell (`contentWidth="fluid"`) provides the width; the `p-card` imposes no `max-width` of its own.

- Fret window row: `display: flex; gap: 16px; align-items: flex-start;` (`.form-row`).
- Toggle groups (roots/qualities/string sets/inversions): `display: flex; flex-wrap: wrap; gap: 6px;`.

## Responsive

| Element          | Mobile (< 768px)                                                                 | Desktop (≥ 768px)     |
| ---------------- | -------------------------------------------------------------------------------- | --------------------- |
| Shell content    | `padding: 0 0 32px` (fluid, see shell)                                           | `padding: 24px`       |
| `.form-row`      | inherits PrimeNG's natural flex-wrap; no explicit rule to stack into a column    | `flex-direction: row` |
| `p-selectbutton` | fits available width by PrimeNG default; no explicit width CSS in this component | same                  |

No component-owned media queries — the only responsive behavior on this page comes from the shell (matches `library-fretboard-drill-form-page` exactly).

## Loading state

Page: `[loading]="!loaded()"` on the shell — while `true`, the shell's built-in skeleton shows. A load failure does not set the shell's `loadError` state — it's reported via toast (`library.triad_shape_drill.load_error`) and the page still ends up `loaded()=true` with `drill()` `null`.

## Empty states

No lists inside the form. N/A.

## CSS classes (component-scoped — `triad-shape-drill-form.component.ts`)

```css
.form-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 16px;
}
.form-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.form-row {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.form-row .form-field {
  flex: 1;
}
.toggle-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.toggle-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  color: var(--text-color);
  font-size: 0.875rem;
  font-weight: 500;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  user-select: none;
}
.toggle-chip.active {
  background: var(--primary-color);
  color: var(--primary-color-text);
  border-color: var(--primary-color);
}
.shortcut-row {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.conditional-input {
  margin-top: 10px;
}
```

The page (`library-triad-shape-drill-form-page.component.ts`) defines no CSS of its own — all header/width layout comes from `app-form-page-shell`.

## i18n keys

| Key                                                 | Spanish                               |
| --------------------------------------------------- | ------------------------------------- |
| `library.triad_shape_drill.new`                     | Nuevo ejercicio de fluidez de tríadas |
| `library.triad_shape_drill.view_title`              | Ver ejercicio de fluidez de tríadas   |
| `library.triad_shape_drill.load_error`              | Error al cargar el ejercicio          |
| `library.triad_shape_drill.save_error`              | Error al guardar el ejercicio         |
| `library.triad_shape_drill.field.name`              | Nombre                                |
| `library.triad_shape_drill.field.fret_from`         | Traste inicial                        |
| `library.triad_shape_drill.field.fret_to`           | Traste final                          |
| `library.triad_shape_drill.field.roots`             | Raíces                                |
| `library.triad_shape_drill.field.all_roots`         | Todas las raíces                      |
| `library.triad_shape_drill.field.qualities`         | Calidades                             |
| `library.triad_shape_drill.field.string_sets`       | Juegos de cuerdas                     |
| `library.triad_shape_drill.field.inversions`        | Inversiones                           |
| `library.triad_shape_drill.field.timer_mode`        | Modo temporizador                     |
| `library.triad_shape_drill.field.countdown_seconds` | Segundos                              |
| `library.triad_shape_drill.field.metronome_bpm`     | BPM                                   |
| `action.save`                                       | Guardar                               |
| `action.back`                                       | Volver                                |

Reused unchanged from `library-triad-shapes-page`: `library.triad_shape.quality.*` (4 keys), `library.triad_shape.string_set.*` (4 keys), `library.triad_shape.inversion.*` (3 keys). `timerModeOptions`' own labels ("Libre", "Cuenta atrás", "Metrónomo") are literal Spanish strings fixed in the component, same convention as `library-fretboard-drill-form-page` — not i18n keys, do not invent translation keys for them.

## Validation

No `ValidationItem[]`/`<app-validation-summary>` on this page or the form component. The only validity signal is `isValid()` (see form component State), gating whether `getValue()` returns non-null; the page disables Guardar with `[disabled]="!formValue()"` — no per-field error messages or a tooltip explaining why it's disabled, same convention as `library-fretboard-drill-form-page`.

Exact `isValid()` condition:

```ts
!!form.controls.name.value?.trim() &&
  selectedRoots().length > 0 &&
  selectedQualities().length > 0 &&
  selectedStringSets().length > 0 &&
  selectedInversions().length > 0 &&
  form.controls.fretTo.value > form.controls.fretFrom.value
```
