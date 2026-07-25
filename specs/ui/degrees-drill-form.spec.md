# DegreesDrillForm

## Metadata

- **Type**: page (contiene un child component reusable)
- **Page selector**: `app-library-degrees-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-degrees-drill-form-page.component.ts`
- **Form selector**: `app-degrees-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/degrees-drill-form.component.ts`
- **Route (create)**: `/library/degrees-drills/new`
- **Route (edit)**: `/library/degrees-drills/:id/edit`
- **Route (view, read-only)**: same page component, `route.data.viewOnly = true` sets `readOnly` on the child form

## Purpose

Formulario para crear y editar un `DegreesDrill` de la biblioteca. Permite seleccionar la escala de referencia, los grados a practicar, la longitud de secuencia y el modo de avance.

---

## Page component (`app-library-degrees-drill-form-page`)

### State

```ts
drillId = signal<string | null>(null)
drill = signal<DegreesDrill | null>(null)
saving = signal(false)
loading = signal(false)
loadError = signal(false)
viewOnly = signal(false) // set from route.data.viewOnly in ngOnInit
degreesDrillService = inject(DegreesDrillService)
router = inject(Router)
route = inject(ActivatedRoute)
messageService = inject(MessageService)
t = inject(TranslateService)
```

### Template (página)

Uses the shared `app-form-page-shell` (`frontend/src/app/infrastructure/shared/form-page-shell.component.ts`) instead of a hand-rolled sticky header. The shell owns the back button, title, loading skeleton and load-error message; the page only projects the child form. There is no shell-level Guardar button here — `showSaveButton` is left at its default `false` because the projected `app-degrees-drill-form` renders its own Guardar/Cancelar row.

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.degrees_drill.view_title'
              : drillId() ? 'library.degrees_drill.edit_title'
              : 'library.degrees_drill.new_title'
  [loading]: loading()
  [loadError]: loadError()
  loadErrorKey="library.degrees_drill.load_error"
  largeSkeletonHeight="160px"
  (back): navigateBack()

  ng-template formPageShellContent
    app-degrees-drill-form
      [initialValue]: drill()
      [saving]: saving()
      [readOnly]: viewOnly()
      (formSaved): onSaved($event)
      (cancelled): navigateBack()
```

### Interactions (página)

- **ngOnInit()**:
  - `viewOnly.set(!!route.snapshot.data['viewOnly'])`.
  - Lee `:id` de la ruta. Si existe: `loading.set(true)`, `DegreesDrillService.getById(id)` → `drill.set(result)`, `drillId.set(id)`, `loading.set(false)`. En error: `loadError.set(true)`, `loading.set(false)`.
  - Si no existe id: nada (modo creación).

- **onSaved(value: DegreesDrillFormValue)**:
  - Si `viewOnly()` → return (no-op; read-only route never calls save, but the child form's own `readOnly` gating means this is a defensive no-op, not the primary guard).
  - `saving.set(true)`.
  - Si `drillId()`: `DegreesDrillService.update(drillId(), value)`. Si no: `DegreesDrillService.create(value)`.
  - En éxito: `router.navigate(['/library/degrees-drills'])`.
  - En error: `messageService.add({ severity: 'error', summary: t.instant('library.degrees_drill.save_error') })`. `saving.set(false)`.

- **navigateBack()**: `router.navigate(['/library/degrees-drills'])`.

---

## Form component (`app-degrees-drill-form`)

Componente reutilizable — funciona tanto embebido en la página library como inline desde el formulario de ejercicio `degree_changes`. Sigue el mismo patrón que `app-sweep-drill-form`.

### Inputs / Outputs

```ts
@Input() initialValue: DegreesDrill | null = null    // null = modo creación
@Input() saving: boolean = false
@Input() readOnly: boolean = false                    // true en la ruta de vista (:id sin /edit)
@Output() formSaved = new EventEmitter<DegreesDrillFormValue>()
@Output() cancelled = new EventEmitter<void>()

interface DegreesDrillFormValue {
  name:            string
  scaleId:         string
  selectedDegrees: number[]        // 0-based índices en Scale.scaleType.intervals
  sequenceLength:  number
  advanceMode:     'bpm' | 'manual'
  beatsPerChord:   number
}

interface DegreeInfo {
  index:   number     // 0-based
  roman:   string     // 'I', 'IIm', 'IIIdim', ...
  quality: 'major' | 'minor' | 'diminished' | 'augmented'
}
```

### State (form component)

```ts
// Reactive form
form = new FormGroup({
  name: new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(1)],
  }),
  sequenceLength: new FormControl(8, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(2)],
  }),
  beatsPerChord: new FormControl(4, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(1)],
  }),
})

// Señales para campos no-FormControl
selectedScaleId = signal<string | null>(null)
selectedDegrees = signal<number[]>([]) // índices 0-based; vacío hasta que se selecciona escala
advanceMode = signal<'bpm' | 'manual'>('bpm')
isTouched = signal(false)

// Listas cargadas
scalesLoading = signal(true)
availableScales = signal<Scale[]>([])

// Computed
selectedScale = computed<Scale | null>(
  () => availableScales().find((s) => s.id === selectedScaleId()) ?? null,
)

// Grados derivados de la escala seleccionada usando deriveScaleDegrees()
availableDegrees = computed<DegreeInfo[]>(() =>
  selectedScale() ? deriveScaleDegrees(selectedScale()!) : [],
)

noDegreeSelected = computed(() => selectedDegrees().length === 0)
noScaleSelected = computed(() => selectedScaleId() === null)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const items: ValidationItem[] = []
  const v = form.getRawValue()
  if (!v.name.trim())
    items.push({ key: 'validation.degrees_drill.name_required', fieldId: 'drill-name' })
  if (!selectedScaleId())
    items.push({ key: 'validation.degrees_drill.scale_required', fieldId: 'drill-scale' })
  if (noDegreeSelected())
    items.push({ key: 'validation.degrees_drill.degrees_required', fieldId: '' })
  if (v.sequenceLength < 2)
    items.push({
      key: 'validation.degrees_drill.sequence_length',
      fieldId: 'drill-sequence-length',
    })
  if (advanceMode() === 'bpm' && v.beatsPerChord < 1)
    items.push({
      key: 'validation.degrees_drill.beats_per_chord',
      fieldId: 'drill-beats-per-chord',
    })
  return items
})

canSave = computed(() => form.valid && !!selectedScaleId() && !noDegreeSelected())

// Opciones
advanceModeOptions = [
  { value: 'bpm', label: t.instant('library.degrees_drill.field.advance_bpm') },
  { value: 'manual', label: t.instant('library.degrees_drill.field.advance_manual') },
]

// Servicios
scaleService = inject(ScaleService)
t = inject(TranslateService)
```

### Utility: `deriveScaleDegrees(scale: Scale): DegreeInfo[]`

Función pura en `frontend/src/app/domain/scale.ts`. Para cada posición `i` (0-based) en `scale.scaleType.intervals`:

```ts
const n = intervals.length
const third = (intervals[(i + 2) % n] - intervals[i] + 12) % 12
const fifth  = (intervals[(i + 4) % n] - intervals[i] + 12) % 12

quality:
  third===4 && fifth===7 → 'major'
  third===3 && fifth===7 → 'minor'
  third===3 && fifth===6 → 'diminished'
  third===4 && fifth===8 → 'augmented'
  else                   → 'major'   // fallback

roman: ROMAN_NUMERALS[i] + qualitySuffix
  // ROMAN_NUMERALS = ['I','II','III','IV','V','VI','VII','VIII','IX','X'] (0-indexed)
  // qualitySuffix: 'major' → '', 'minor' → 'm', 'diminished' → 'dim', 'augmented' → 'aug'
```

### Template (form component)

```
div.degrees-drill-form [formGroup]="form"

  // ── Sección 1: Nombre ──────────────────────────────────────────────

  div.form-field
    label.form-label for="drill-name"
      → 'library.degrees_drill.field.name' | translate
    input pInputText id="drill-name"
      formControlName="name"
      style="width:100%"
      [placeholder]: 'library.degrees_drill.field.name_placeholder' | translate
      (blur): isTouched.set(true)

  // ── Sección 2: Escala ──────────────────────────────────────────────

  div.form-field
    label.form-label for="drill-scale"
      → 'library.degrees_drill.field.scale' | translate

    @if scalesLoading()
      p-skeleton height="40px"
    @else
      p-select id="drill-scale"
        [options]: availableScales()
        [(ngModel)]: selectedScaleId
        [ngModelOptions]: { standalone: true }
        optionLabel="name"
        optionValue="id"
        [filter]
        filterBy="name"
        [placeholder]: 'library.degrees_drill.field.scale_placeholder' | translate
        [showClear]
        styleClass="w-full"
        (onChange): onScaleChange($event.value)

    @if isTouched() && !selectedScaleId()
      span.error-text
        → 'validation.degrees_drill.scale_required' | translate

  // ── Sección 3: Grados seleccionados ──────────────────────────────

  div.form-field
    label.form-label
      → 'library.degrees_drill.field.degrees' | translate

    @if !selectedScale()
      p.help-text
        → 'library.degrees_drill.field.degrees_hint' | translate

    @else
      div.toggle-group
        @for (degree of availableDegrees(); track degree.index)
          span.toggle-chip
            [class.active]:     selectedDegrees().includes(degree.index)
            [class.major]:      degree.quality === 'major'
            [class.minor]:      degree.quality === 'minor'
            [class.diminished]: degree.quality === 'diminished'
            (click): toggleDegree(degree.index)
            → degree.roman   // 'I', 'IIm', 'IIIdim', etc.

      div.shortcut-row
        p-button size="small" severity="secondary" [outlined]
          [label]: 'library.degrees_drill.field.select_all' | translate
          (onClick): selectAllDegrees()
        p-button size="small" severity="secondary" [outlined]
          [label]: 'library.degrees_drill.field.select_primary' | translate
          (onClick): selectPrimaryDegrees()

    @if noDegreeSelected() && isTouched() && selectedScale()
      span.error-text
        → 'validation.degrees_drill.degrees_required' | translate

  // ── Sección 4: Longitud de secuencia ──────────────────────────────

  div.form-field
    label.form-label for="drill-sequence-length"
      → 'library.degrees_drill.field.sequence_length' | translate
    p-inputnumber inputId="drill-sequence-length"
      formControlName="sequenceLength"
      [min]="2" [max]="32"
      [showButtons] buttonLayout="horizontal"
      incrementButtonIcon="pi pi-plus"
      decrementButtonIcon="pi pi-minus"
      suffix=" acordes"
      styleClass="w-full"

  // ── Sección 5: Modo de avance ──────────────────────────────────────

  div.form-field
    label.form-label
      → 'library.degrees_drill.field.advance_mode' | translate
    p-selectbutton
      [options]: advanceModeOptions
      optionLabel="label"
      optionValue="value"
      [ngModel]: advanceMode()
      [ngModelOptions]: { standalone: true }
      (onChange): setAdvanceMode($event.value)

    @if advanceMode() === 'bpm'
      div.form-field.conditional-input
        label.form-label for="drill-beats-per-chord"
          → 'library.degrees_drill.field.beats_per_chord' | translate
        p-inputnumber inputId="drill-beats-per-chord"
          formControlName="beatsPerChord"
          [min]="1" [max]="16"
          [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus"
          decrementButtonIcon="pi pi-minus"
          suffix=" tiempos"
        p.help-text
          → 'library.degrees_drill.field.beats_hint' | translate

  // ── Validación y acciones ──────────────────────────────────────────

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

- **ngOnInit()**:
  1. `loadScales()` — siempre.
  2. Si `initialValue` no es null (edición): espera a que carguen las escalas, luego `fillFromDrill(initialValue)`.

- **loadScales()**:
  - `scalesLoading.set(true)`.
  - `ScaleService.getAll()` → `availableScales.set(result)`.
  - Si modo edición y `initialValue` tiene `scaleId`: `selectedScaleId.set(initialValue.scaleId)`, regenera `availableDegrees`, luego `selectedDegrees.set(initialValue.selectedDegrees)`.
  - `scalesLoading.set(false)` (en finally).

- **fillFromDrill(drill: DegreesDrill)**:
  - `form.patchValue({ name: drill.name, sequenceLength: drill.sequenceLength, beatsPerChord: drill.beatsPerChord })`.
  - `selectedScaleId.set(drill.scaleId)`.
  - `advanceMode.set(drill.advanceMode)`.
  - `selectedDegrees.set([...drill.selectedDegrees])`.
  - Si `advanceMode === 'manual'`: `form.controls.beatsPerChord.clearValidators()`, `form.controls.beatsPerChord.updateValueAndValidity()`.

- **onScaleChange(scaleId: string | null)**:
  - `selectedScaleId.set(scaleId)`.
  - `selectedDegrees.set([])`.
  - Si `scaleId` no es null: `selectedDegrees.set(availableDegrees().map(d => d.index))` — seleccionar todos por defecto.
  - `isTouched.set(true)`.

- **toggleDegree(index: number)**:
  - Si ya está en `selectedDegrees()` y `selectedDegrees().length > 1` → lo elimina.
  - Si ya está y solo queda 1 → no hace nada (mínimo 1 grado).
  - Si no está → lo añade.
  - `isTouched.set(true)`.

- **selectAllDegrees()**: `selectedDegrees.set(availableDegrees().map(d => d.index))`. `isTouched.set(true)`.

- **selectPrimaryDegrees()**:
  Selecciona los grados mayor del primer grupo tonal (I, IV, V si existen — índices donde `quality === 'major'`, máximo 3). Si no hay ningún 'major' → selecciona todos.
  `isTouched.set(true)`.

- **setAdvanceMode(mode: 'bpm' | 'manual')**:
  - `advanceMode.set(mode)`.
  - Si `mode === 'manual'`: `form.controls.beatsPerChord.clearValidators()`, `form.controls.beatsPerChord.updateValueAndValidity()`.
  - Si `mode === 'bpm'`: `form.controls.beatsPerChord.setValidators([Validators.required, Validators.min(1)])`, `form.controls.beatsPerChord.updateValueAndValidity()`.

- **onSave()**:
  - `isTouched.set(true)`.
  - Si `!canSave()` → return.
  - Construye `DegreesDrillFormValue`:
    ```ts
    {
      name:            form.controls.name.value.trim(),
      scaleId:         selectedScaleId()!,
      selectedDegrees: selectedDegrees(),
      sequenceLength:  form.controls.sequenceLength.value,
      advanceMode:     advanceMode(),
      beatsPerChord:   form.controls.beatsPerChord.value,
    }
    ```
  - `formSaved.emit(value)`.

---

## Layout

### Página

Columna única. `max-width: 640px; margin: 0 auto; padding: 0 0 48px 0`.

### Sticky header

`position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`.

Flex row, `justify-content: space-between; align-items: center; padding: 12px 24px; gap: 16px`.

### Form

`display: flex; flex-direction: column; gap: 20px; padding: 24px`.

`.shortcut-row`: `display: flex; gap: 8px; margin-top: 4px`.

`.form-actions`: `display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; padding-top: 16px; border-top: 1px solid var(--surface-border)`.

## Responsive

| Elemento              | Móvil (< 768px)                                        | Escritorio (≥ 768px)                             |
| --------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| `.page-content`       | `padding: 0 0 32px`                                    | `max-width: 640px; padding: 0 0 48px`            |
| `.degrees-drill-form` | `padding: 16px`                                        | `padding: 24px`                                  |
| `.form-actions`       | `flex-direction: column-reverse; align-items: stretch` | `flex-direction: row; justify-content: flex-end` |
| `.toggle-group`       | `flex-wrap: wrap`                                      | `flex-wrap: wrap`                                |
| `p-selectbutton`      | `width: 100%`                                          | `width: auto`                                    |
| `.shortcut-row`       | `flex-wrap: wrap`                                      | `flex-direction: row`                            |

## Loading state

En edición: mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado (tres `p-skeleton`, con la franja grande a `largeSkeletonHeight="160px"`). Si `loadError()` es true, el shell muestra `p-message severity="error"` con `'library.degrees_drill.load_error'`. Ninguno de los dos estados es responsabilidad de esta página — están implementados una sola vez dentro del shell (ver `specs/ui/_template-page-form.spec.md`).

Mientras carga la lista de escalas (`scalesLoading()`, dentro del form component): `p-skeleton height="40px"` en lugar del `p-select` de escala.

## Empty states

- **Sin escalas disponibles**: el `p-select` queda vacío con el placeholder. Añadir texto de ayuda visible debajo: `p.help-text → 'library.degrees_drill.field.no_scales' | translate`.
- **Sin escala seleccionada**: la sección de grados muestra `p.help-text → 'library.degrees_drill.field.degrees_hint' | translate` en lugar del toggle-group.

## CSS classes (component-scoped — `degrees-drill-form.component.ts`)

```css
.degrees-drill-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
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

.toggle-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.toggle-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 14px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  color: var(--text-color);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.02em;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  user-select: none;
  min-width: 48px;
  text-align: center;
}

.toggle-chip:hover {
  background: var(--surface-hover);
}

.toggle-chip.active {
  background: var(--primary-color);
  color: var(--primary-color-text);
  border-color: var(--primary-color);
}

/* Tono visual de calidad cuando NO está activo */
.toggle-chip.minor:not(.active) {
  color: var(--text-color-secondary);
}

.toggle-chip.diminished:not(.active) {
  color: var(--text-color-secondary);
  font-style: italic;
}

.shortcut-row {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.conditional-input {
  margin-top: 10px;
}

.help-text {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
  font-style: italic;
}

.error-text {
  color: var(--danger-color);
  font-size: var(--text-sm);
  margin-top: 2px;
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
  .degrees-drill-form {
    padding: 16px;
  }

  .form-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
```

La página (`library-degrees-drill-form-page.component.ts`) no define CSS propio — el header sticky, el título y el ancho/padding del área de contenido (`contentWidth` no especificado → `narrow`, 640px) son responsabilidad exclusiva de `app-form-page-shell` (ver `frontend/src/app/infrastructure/shared/form-page-shell.component.ts`).

## i18n keys

| Key                                             | Spanish                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `library.degrees_drill.new_title`               | Nuevo degrees drill                                                     |
| `library.degrees_drill.edit_title`              | Editar degrees drill                                                    |
| `library.degrees_drill.load_error`              | Error al cargar el drill                                                |
| `library.degrees_drill.save_error`              | Error al guardar el drill                                               |
| `library.degrees_drill.field.name`              | Nombre                                                                  |
| `library.degrees_drill.field.name_placeholder`  | Ej: Grados de Sol mayor I IV V                                          |
| `library.degrees_drill.field.scale`             | Escala                                                                  |
| `library.degrees_drill.field.scale_placeholder` | Selecciona una escala                                                   |
| `library.degrees_drill.field.no_scales`         | No hay escalas en la biblioteca. Crea una desde /library/scales.        |
| `library.degrees_drill.field.degrees`           | Grados a practicar                                                      |
| `library.degrees_drill.field.degrees_hint`      | Selecciona primero una escala para ver los grados disponibles.          |
| `library.degrees_drill.field.select_all`        | Todos                                                                   |
| `library.degrees_drill.field.select_primary`    | I IV V                                                                  |
| `library.degrees_drill.field.sequence_length`   | Acordes por secuencia                                                   |
| `library.degrees_drill.field.advance_mode`      | Modo de avance                                                          |
| `library.degrees_drill.field.advance_bpm`       | BPM                                                                     |
| `library.degrees_drill.field.advance_manual`    | Manual                                                                  |
| `library.degrees_drill.field.beats_per_chord`   | Tiempos por acorde                                                      |
| `library.degrees_drill.field.beats_hint`        | Usa el BPM del ejercicio. A 60 BPM con 4 tiempos, cada acorde dura 4 s. |
| `validation.degrees_drill.name_required`        | El nombre es obligatorio                                                |
| `validation.degrees_drill.scale_required`       | Selecciona una escala                                                   |
| `validation.degrees_drill.degrees_required`     | Selecciona al menos un grado                                            |
| `validation.degrees_drill.sequence_length`      | La longitud mínima es 2 acordes                                         |
| `validation.degrees_drill.beats_per_chord`      | El mínimo de tiempos por acorde es 1                                    |
| `action.save`                                   | Guardar                                                                 |
| `action.cancel`                                 | Cancelar                                                                |
| `action.back`                                   | Volver                                                                  |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

| Key                                         | fieldId                 | Condición                                                        |
| ------------------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| `validation.degrees_drill.name_required`    | `drill-name`            | `form.controls.name.invalid`                                     |
| `validation.degrees_drill.scale_required`   | `drill-scale`           | `!selectedScaleId()`                                             |
| `validation.degrees_drill.degrees_required` | —                       | `noDegreeSelected() && !!selectedScale()`                        |
| `validation.degrees_drill.sequence_length`  | `drill-sequence-length` | `form.controls.sequenceLength.invalid`                           |
| `validation.degrees_drill.beats_per_chord`  | `drill-beats-per-chord` | `advanceMode() === 'bpm' && form.controls.beatsPerChord.invalid` |

El botón "Guardar" está deshabilitado mientras `!canSave()`. Los errores de grados se muestran también inline bajo el toggle-group (ver template).
