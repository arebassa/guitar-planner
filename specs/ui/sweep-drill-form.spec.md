# SweepDrillForm

## Metadata

- **Type**: page (contiene un child component reusable)
- **Page selector**: `app-library-sweep-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-sweep-drill-form-page.component.ts`
- **Form selector**: `app-sweep-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/sweep-drill-form.component.ts`
- **Route (create)**: `/library/sweep-drills/new`
- **Route (edit)**: `/library/sweep-drills/:id/edit`
- **Route (view, read-only)**: same page component, `route.data.viewOnly = true` sets `readOnly` on the child form

## Purpose

Formulario para crear y editar un `SweepDrill` de la biblioteca. Usado desde la página de library y opcionalmente de forma inline desde el formulario de ejercicio `fretboard_sweep`.

---

## Page component (`app-library-sweep-drill-form-page`)

### State

- `drillId = signal<string | null>(null)` — null en creación; poblado desde la ruta en edición
- `drill = signal<SweepDrill | null>(null)` — null en creación; cargado en edición
- `saving = signal(false)`
- `loading = signal(false)`
- `viewOnly = signal(false)` — set from `route.data.viewOnly` in `ngOnInit`
- `sweepDrillService = inject(SweepDrillService)`
- `router = inject(Router)`
- `route = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

### Template (página)

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. The shell owns the back button, title and loading skeleton; there is no shell-level Guardar button (`showSaveButton` left at its default `false`) because the projected `app-sweep-drill-form` renders its own Guardar/Cancelar row.

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.sweep_drill.view_title'
              : drillId() ? 'library.sweep_drill.edit_title'
              : 'library.sweep_drill.new_title'
  [loading]: loading()
  largeSkeletonHeight="120px"
  (back): navigateBack()

  ng-template formPageShellContent
    app-sweep-drill-form
      [initialValue]: drill()
      [saving]: saving()
      [readOnly]: viewOnly()
      (formSaved): onSaved($event)
      (cancelled): navigateBack()
```

Nota: esta página no pasa `loadError`/`loadErrorKey` al shell — a diferencia de `degrees-drill-form`/`spiderwalk-drill-form`, un fallo de carga aquí se comunica vía toast y navegación de vuelta (ver `ngOnInit` abajo), no vía el estado `loadError` del shell.

### Interactions (página)

- **ngOnInit()**:
  - `viewOnly.set(!!route.snapshot.data['viewOnly'])`.
  - Lee `:id` de la ruta. Si existe: `loading.set(true)`, `SweepDrillService.getById(id)` → `drill.set(result)`, `drillId.set(id)`, `loading.set(false)`. En error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('library.sweep_drill.load_error') })` + `navigateBack()`.
  - Si no existe id: nada (modo creación).

- **onSaved(value: SweepDrillFormValue)**:
  - Si `viewOnly()` → return.
  - `saving.set(true)`.
  - Si `drillId()`: `SweepDrillService.update(drillId(), value)`. Si no: `SweepDrillService.create(value)`.
  - En éxito: `router.navigate(['/library/sweep-drills'])`.
  - En error: `messageService.add({ severity: 'error', ... })`. `saving.set(false)`.

- **navigateBack()**: `router.navigate(['/library/sweep-drills'])`.

---

## Form component (`app-sweep-drill-form`)

Componente reutilizable — funciona tanto embebido en la página library como inline desde el ejercicio `fretboard_sweep`. Sigue el mismo patrón que `app-fretboard-drill-form`.

### Inputs / Outputs

```ts
@Input() initialValue: SweepDrill | null = null    // null = modo creación
@Input() saving: boolean = false
@Input() readOnly: boolean = false                  // true en la ruta de vista (:id sin /edit)
@Output() formSaved = new EventEmitter<SweepDrillFormValue>()
@Output() cancelled = new EventEmitter<void>()

interface SweepDrillFormValue {
  name: string
  allowedNotes: ChromaticNote[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: { mode: 'countdown'; seconds: number } | { mode: 'free' }
  noteCount: number | null
}
```

### State (form component)

```ts
// Reactive form
form = new FormGroup({
  name:          new FormControl('', [Validators.required, Validators.minLength(1)]),
  fretFrom:      new FormControl(0, [Validators.required, Validators.min(0), Validators.max(21)]),
  fretTo:        new FormControl(12, [Validators.required, Validators.min(1), Validators.max(22)]),
  noteCount:     new FormControl<number | null>(10),
  timerSeconds:  new FormControl(10, [Validators.required, Validators.min(1)]),
})

// Señales para campos no-FormControl
selectedNotes   = signal<ChromaticNote[]>([...CHROMATIC_NOTES])  // todas por defecto
selectedStrings = signal<number[]>([1, 2, 3, 4, 5, 6])          // todas por defecto
timerMode       = signal<'countdown' | 'free'>('countdown')
infinite        = signal(false)                                   // noteCount null
isTouched       = signal(false)

// Computed
pendingValidations = computed<ValidationItem[]>(() => { ... })
fretRangeInvalid   = computed(() =>
  (form.controls.fretTo.value ?? 0) <= (form.controls.fretFrom.value ?? 0)
)
noNotesSelected    = computed(() => selectedNotes().length === 0)
noStringsSelected  = computed(() => selectedStrings().length === 0)

// Constantes
allNotes: ChromaticNote[]  = CHROMATIC_NOTES   // ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
naturalNotes: ChromaticNote[] = NATURAL_NOTES  // ['C','D','E','F','G','A','B']
stringOptions: number[] = [1, 2, 3, 4, 5, 6]
stringNames: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
timerModeOptions = [
  { value: 'countdown', label: t.instant('library.sweep_drill.field.timer_countdown') },
  { value: 'free',      label: t.instant('library.sweep_drill.field.timer_free') },
]

// Servicios
t = inject(TranslateService)
```

### Template (form component)

```
div.sweep-drill-form [formGroup]="form"

  // ── Sección 1: Nombre ──────────────────────────────────────────────

  div.form-field
    label.form-label for="drill-name"
      → 'library.sweep_drill.field.name' | translate
    input pInputText id="drill-name"
      formControlName="name"
      style="width:100%"
      (blur): isTouched.set(true)

  // ── Sección 2: Notas permitidas ────────────────────────────────────

  div.form-field
    label.form-label
      → 'library.sweep_drill.field.allowed_notes' | translate

    div.toggle-group
      @for (note of allNotes; track note)
        span.toggle-chip
          [class.active]: selectedNotes().includes(note)
          (click): toggleNote(note)
          → note   // 'C', 'C#', 'D', etc.

    div.shortcut-row
      p-button size="small" severity="secondary" [outlined]
        [label]: 'library.sweep_drill.field.natural_only' | translate
        (onClick): setNaturalNotes()
      p-button size="small" severity="secondary" [outlined]
        [label]: 'library.sweep_drill.field.all_notes' | translate
        (onClick): setAllNotes()

    @if noNotesSelected() && isTouched()
      span.error-text
        → 'validation.sweep_drill.notes_required' | translate

  // ── Sección 3: Cuerdas ─────────────────────────────────────────────

  div.form-field
    label.form-label
      → 'library.sweep_drill.field.strings' | translate

    div.string-labels
      // Nombres de cuerdas encima de los chips: e B G D A E (de 1 a 6)
      @for (s of stringOptions; track s)
        span → stringNames[s]

    div.toggle-group
      @for (s of stringOptions; track s)
        span.toggle-chip.string-chip
          [class.active]: selectedStrings().includes(s)
          (click): toggleString(s)
          → s   // 1, 2, 3, 4, 5, 6

    @if noStringsSelected() && isTouched()
      span.error-text
        → 'validation.sweep_drill.strings_required' | translate

  // ── Sección 4: Rango de trastes ────────────────────────────────────

  div.form-row
    div.form-field
      label.form-label for="drill-fret-from"
        → 'library.sweep_drill.field.fret_from' | translate
      p-inputnumber inputId="drill-fret-from"
        formControlName="fretFrom"
        [min]="0" [max]="21"
        [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus"
        decrementButtonIcon="pi pi-minus"
    div.form-field
      label.form-label for="drill-fret-to"
        → 'library.sweep_drill.field.fret_to' | translate
      p-inputnumber inputId="drill-fret-to"
        formControlName="fretTo"
        [min]="1" [max]="22"
        [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus"
        decrementButtonIcon="pi pi-minus"

  @if fretRangeInvalid() && isTouched()
    span.error-text
      → 'validation.sweep_drill.fret_range_invalid' | translate

  // ── Sección 5: Timer ───────────────────────────────────────────────

  div.form-field
    label.form-label
      → 'library.sweep_drill.field.timer_mode' | translate
    p-selectbutton
      [options]: timerModeOptions
      optionLabel="label" optionValue="value"
      [ngModel]: timerMode()
      [ngModelOptions]: { standalone: true }
      (onChange): setTimerMode($event.value)

    @if timerMode() === 'countdown'
      div.form-field.conditional-input
        label.form-label for="drill-timer-seconds"
          → 'library.sweep_drill.field.countdown_seconds' | translate
        p-inputnumber inputId="drill-timer-seconds"
          formControlName="timerSeconds"
          [min]="1" [max]="300"
          [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus"
          decrementButtonIcon="pi pi-minus"
          suffix=" s"

  // ── Sección 6: Número de notas ─────────────────────────────────────

  div.form-field
    label.form-label
      → 'library.sweep_drill.field.note_count' | translate
    div.inline-row
      p-inputnumber
        formControlName="noteCount"
        [min]="1"
        [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus"
        decrementButtonIcon="pi pi-minus"
        [disabled]: infinite()
      p-toggleswitch
        [ngModel]: infinite()
        [ngModelOptions]: { standalone: true }
        (onChange): setInfinite($event.checked)
        inputId="infinite-toggle"
      label for="infinite-toggle" style="font-size:0.875rem;cursor:pointer"
        → 'library.sweep_drill.field.infinite' | translate

  // ── Validación y acciones ──────────────────────────────────────────

  app-validation-summary
    [items]: pendingValidations()
    [visible]: isTouched() && (form.invalid || noNotesSelected() || noStringsSelected() || fretRangeInvalid())

  div.form-actions
    p-button severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): cancelled.emit()
    span [pTooltip]: pendingValidations()[0]?.key | translate  tooltipPosition="top"
      p-button
        [label]: 'action.save' | translate
        [loading]: saving
        [disabled]: form.invalid || noNotesSelected() || noStringsSelected() || fretRangeInvalid()
        (onClick): onSave()
```

### Interactions (form component)

- **ngOnInit()**:
  - Si `initialValue` no es null (edición): pre-rellena `form.patchValue(...)`, `selectedNotes.set(...)`, `selectedStrings.set(...)`, `timerMode.set(...)`, `infinite.set(initialValue.noteCount === null)`.
  - Si `initialValue` es null (creación): valores por defecto ya en el FormGroup.

- **toggleNote(note)**:
  - Si ya está en `selectedNotes()` → lo elimina (sólo si quedaría al menos 1).
  - Si no está → lo añade.
  - `isTouched.set(true)`.

- **toggleString(s)**:
  - Si ya está en `selectedStrings()` → lo elimina (sólo si quedaría al menos 1).
  - Si no está → lo añade.
  - `isTouched.set(true)`.

- **setNaturalNotes()**: `selectedNotes.set([...NATURAL_NOTES])`. `isTouched.set(true)`.

- **setAllNotes()**: `selectedNotes.set([...CHROMATIC_NOTES])`. `isTouched.set(true)`.

- **setTimerMode(mode)**:
  - `timerMode.set(mode)`.
  - Si `mode === 'free'` → `form.controls.timerSeconds.clearValidators()`, `form.controls.timerSeconds.updateValueAndValidity()`.
  - Si `mode === 'countdown'` → `form.controls.timerSeconds.setValidators([Validators.required, Validators.min(1)])`, `form.controls.timerSeconds.updateValueAndValidity()`.

- **setInfinite(checked)**:
  - `infinite.set(checked)`.
  - Si `checked` → `form.controls.noteCount.setValue(null)`, `form.controls.noteCount.clearValidators()`.
  - Si no → `form.controls.noteCount.setValue(10)`, `form.controls.noteCount.setValidators([Validators.required, Validators.min(1)])`.
  - `form.controls.noteCount.updateValueAndValidity()`.

- **onSave()**:
  - `isTouched.set(true)`.
  - Si hay errores de validación → return.
  - Construye `SweepDrillFormValue`:
    ```ts
    {
      name: form.controls.name.value.trim(),
      allowedNotes: selectedNotes(),
      strings: selectedStrings(),
      fretFrom: form.controls.fretFrom.value,
      fretTo: form.controls.fretTo.value,
      timer: timerMode() === 'countdown'
        ? { mode: 'countdown', seconds: form.controls.timerSeconds.value }
        : { mode: 'free' },
      noteCount: infinite() ? null : form.controls.noteCount.value,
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

La `.form-row` (fret range) usa `display: flex; gap: 16px`.

`.inline-row` (noteCount + toggle): `display: flex; align-items: center; gap: 10px`.

`.form-actions`: `display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px`.

## Responsive

| Elemento         | Móvil (< 768px)                                        | Escritorio (≥ 768px)                             |
| ---------------- | ------------------------------------------------------ | ------------------------------------------------ |
| `.page-content`  | `padding: 16px; max-width: 100%`                       | `max-width: 640px; padding: 24px`                |
| `.form-row`      | `flex-direction: column`                               | `flex-direction: row`                            |
| `.form-actions`  | `flex-direction: column-reverse; align-items: stretch` | `flex-direction: row; justify-content: flex-end` |
| `.toggle-group`  | `flex-wrap: wrap`                                      | `flex-wrap: wrap`                                |
| `p-selectbutton` | `width: 100%`                                          | `width: auto`                                    |

## Loading state

En edición: mientras `loading()` es true, `app-form-page-shell` muestra su skeleton incorporado (tres `p-skeleton`, franja grande a `largeSkeletonHeight="120px"`) — no es responsabilidad de esta página, está implementado una sola vez dentro del shell. Si falla la carga: `p-toast severity="error"` + `navigateBack()` (no se usa el `loadError` del shell aquí, ver nota en Template).

## Empty states

Sin listas en el formulario. No aplica.

## CSS classes (component-scoped — `sweep-drill-form.component.ts`)

```css
.sweep-drill-form {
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
  font-size: var(--text-sm);
  font-weight: 500;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  user-select: none;
}

.toggle-chip:hover {
  background: var(--surface-hover);
}

.toggle-chip.active {
  background: var(--primary-color);
  color: var(--primary-color-text);
  border-color: var(--primary-color);
}

.string-chip {
  width: 36px;
  height: 36px;
  padding: 0;
}

.string-labels {
  display: flex;
  gap: 6px;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  padding-bottom: 2px;
}

.string-labels span {
  width: 36px;
  text-align: center;
}

.shortcut-row {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.conditional-input {
  margin-top: 10px;
}

.inline-row {
  display: flex;
  align-items: center;
  gap: 10px;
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
  .sweep-drill-form {
    padding: 16px;
  }

  .form-row {
    flex-direction: column;
  }

  .form-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
```

La página (`library-sweep-drill-form-page.component.ts`) no define CSS propio — el header sticky, el título y el ancho/padding del área de contenido (`contentWidth` no especificado → `narrow`, 640px) son responsabilidad exclusiva de `app-form-page-shell`.

## i18n keys

| Key                                           | Spanish                                            |
| --------------------------------------------- | -------------------------------------------------- |
| `library.sweep_drill.new_title`               | Nuevo sweep drill                                  |
| `library.sweep_drill.edit_title`              | Editar sweep drill                                 |
| `library.sweep_drill.field.name`              | Nombre                                             |
| `library.sweep_drill.field.name_placeholder`  | Ej: Notas naturales en cuerdas graves              |
| `library.sweep_drill.field.allowed_notes`     | Notas permitidas                                   |
| `library.sweep_drill.field.natural_only`      | Solo naturales                                     |
| `library.sweep_drill.field.all_notes`         | Todas                                              |
| `library.sweep_drill.field.strings`           | Cuerdas                                            |
| `library.sweep_drill.field.fret_from`         | Traste desde                                       |
| `library.sweep_drill.field.fret_to`           | Traste hasta                                       |
| `library.sweep_drill.field.timer_mode`        | Modo de timer                                      |
| `library.sweep_drill.field.timer_countdown`   | Cuenta atrás                                       |
| `library.sweep_drill.field.timer_free`        | Libre                                              |
| `library.sweep_drill.field.countdown_seconds` | Segundos por nota                                  |
| `library.sweep_drill.field.note_count`        | Número de notas                                    |
| `library.sweep_drill.field.infinite`          | Sesión abierta                                     |
| `library.sweep_drill.save_error`              | Error al guardar el drill                          |
| `validation.sweep_drill.name_required`        | El nombre es obligatorio                           |
| `validation.sweep_drill.notes_required`       | Selecciona al menos una nota                       |
| `validation.sweep_drill.strings_required`     | Selecciona al menos una cuerda                     |
| `validation.sweep_drill.fret_range_invalid`   | El traste hasta debe ser mayor que el traste desde |
| `action.save`                                 | Guardar                                            |
| `action.cancel`                               | Cancelar                                           |
| `action.back`                                 | Volver                                             |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && (form.invalid || noNotesSelected() || noStringsSelected() || fretRangeInvalid())`:

| Key                                         | fieldId         | Condición                    |
| ------------------------------------------- | --------------- | ---------------------------- |
| `validation.sweep_drill.name_required`      | `drill-name`    | `form.controls.name.invalid` |
| `validation.sweep_drill.notes_required`     | —               | `noNotesSelected()`          |
| `validation.sweep_drill.strings_required`   | —               | `noStringsSelected()`        |
| `validation.sweep_drill.fret_range_invalid` | `drill-fret-to` | `fretRangeInvalid()`         |

Errores de cuerdas y notas se muestran también inline debajo del campo correspondiente (ver template). El botón "Guardar" está deshabilitado mientras haya cualquier error.
