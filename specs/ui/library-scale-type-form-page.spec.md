# LibraryScaleTypeFormPage

## Metadata

- **Type**: page
- **Selector**: `app-library-scale-type-form-page`
- **File**: `frontend/src/app/infrastructure/library/library-scale-type-form-page.component.ts`
- **Route (create)**: `/library/scale-types/new`
- **Route (edit)**: `/library/scale-types/:id/edit`

## Purpose

Formulario para crear y editar un ScaleType. El usuario introduce un nombre y define la fórmula de intervalos mediante una cuadrícula cromática de 12 notas. La tónica (C / offset 0) es siempre obligatoria y no se puede deseleccionar.

## State

- `scaleType = signal<ScaleType | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.scaleType() !== null)`
- `loading = signal(false)` — true mientras carga en modo edición
- `form: FormGroup` con controles:
  - `name: FormControl<string>` — requerido, min 1 char, max 100
  - `intervals: FormControl<number[]>` — requerido, mínimo 2 elementos (siempre incluye 0)
- `isTouched = signal(false)` — true tras la primera interacción
- `pendingValidations = computed<ValidationItem[]>(...)` — items del validation summary
- `intervalPreview = computed<string>(...)` — nombre de las notas seleccionadas desde C, separadas por espacio
- `scaleTypeService = inject(ScaleTypeService)`
- `router = inject(Router)`
- `activatedRoute = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const CHROMATIC_NOTES = [
  { offset: 0, name: 'C' },
  { offset: 1, name: 'C#' },
  { offset: 2, name: 'D' },
  { offset: 3, name: 'D#' },
  { offset: 4, name: 'E' },
  { offset: 5, name: 'F' },
  { offset: 6, name: 'F#' },
  { offset: 7, name: 'G' },
  { offset: 8, name: 'G#' },
  { offset: 9, name: 'A' },
  { offset: 10, name: 'A#' },
  { offset: 11, name: 'B' },
] as const
```

## Template

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()

    h1.page-title
      @if isEditMode()
        → 'library.scale_type.edit_title' | translate
      @else
        → 'library.scale_type.new_title' | translate

    p-button severity="primary"
      [label]: 'action.save' | translate
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  @if isTouched() && form.invalid
    app-validation-summary
      [items]: pendingValidations()
```

### Sección — Información [formGroup]="form"

```
p-card
  header: → 'library.scale_type.section.info' | translate

  div.page-content

    // Campo: nombre
    div.field
      p-floatlabel
        input pInputText id="field-name"
          [formControl]="form.controls.name"
          (input): isTouched.set(true)
        label for="field-name"
          → 'library.scale_type.field.name' | translate

    // Campo: intervalos — cuadrícula cromática
    div.field
      label.field-label for="interval-grid"
        → 'library.scale_type.field.intervals' | translate

      div.interval-grid id="interval-grid"
        @for note of chromaticNotes; track note.offset
          button.interval-btn type="button"
            [class.interval-btn--active]="isSelected(note.offset)"
            [class.interval-btn--root]="note.offset === 0"
            [disabled]="note.offset === 0"   // la tónica siempre activa
            [attr.aria-pressed]="isSelected(note.offset)"
            [attr.aria-label]="note.name"
            (click): toggleInterval(note.offset)
            → note.name

      // Preview de la escala resultante
      @if form.controls.intervals.value.length > 1
        div.interval-preview
          span.interval-preview__label → 'library.scale_type.intervals_preview' | translate
          span.interval-preview__notes → intervalPreview()
          span.interval-preview__count
            → form.controls.intervals.value.length + ' ' + ('library.scale_type.notes_label' | translate)
```

## Interactions

- **ngOnInit**:
  - En modo edición (`:id` en la ruta): `loading.set(true)` → `ScaleTypeService.getById(id)` → `scaleType.set(result)` → `patchForm(result)` → `loading.set(false)`. En error: `p-toast severity="error"` con `i18n: 'library.scale_type.load_error'` + `navigateBack()`.
  - En modo creación: inicializa `form.controls.intervals` con `[0]` (tónica siempre presente).

- **patchForm(st)**: `form.patchValue({ name: st.name, intervals: [...st.intervals] })`. No se llama `isTouched.set(true)`.

- **isSelected(offset)**: `form.controls.intervals.value.includes(offset)`.

- **toggleInterval(offset)**: si `offset === 0` no hace nada. Si el offset está en el array lo elimina; si no lo añade. Reordena el array `[...new Set([0, ...updated])].sort((a,b) => a-b)`. Actualiza `form.controls.intervals` con `setValue([...])`. Llama `isTouched.set(true)`.

- **intervalPreview** (computed): `form.controls.intervals.value.map(n => CHROMATIC_NOTES[n].name).join(' ')`.

- **navigateBack()**: `router.navigate(['/library/scale-types'])`.

- **onSave()**:
  - Si `form.invalid` → no hace nada.
  - Construye `payload = { name: form.controls.name.value.trim(), intervals: form.controls.intervals.value }`.
  - Modo creación: `ScaleTypeService.create(payload)` → navega a `/library/scale-types`. En error: `p-toast severity="error"` con `i18n: 'library.scale_type.create_error'`.
  - Modo edición: `ScaleTypeService.update(id, payload)` → navega a `/library/scale-types`. En error: `p-toast severity="error"` con `i18n: 'library.scale_type.update_error'`.

## Layout

### Estructura de página

Columna única centrada. Ancho máximo del card: `640px`. Gap entre secciones: `24px`. Padding de página: `24px` desktop, `16px` móvil.

```
div.sticky-header        // posición sticky top: var(--topnav-height, 56px)
div.page-content         // padding: 24px; display: flex; flex-direction: column; gap: 24px; max-width: 640px; margin: 0 auto
  p-card                 // única sección
    div.field            // campo nombre — ancho completo
    div.field            // cuadrícula de intervalos — ancho completo
    div.interval-preview // preview — ancho completo, visible si hay ≥ 2 notas
```

### Sticky header

`position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15);`

Altura interior (`.sticky-header__bar`): `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px;`

## Responsive

| Elemento              | Móvil (< 768px)                         | Escritorio (≥ 768px)                              |
| --------------------- | --------------------------------------- | ------------------------------------------------- |
| `.page-content`       | `padding: 16px; max-width: 100%`        | `padding: 24px; max-width: 640px; margin: 0 auto` |
| `.interval-grid`      | `grid-template-columns: repeat(6, 1fr)` | `grid-template-columns: repeat(12, 1fr)`          |
| `.sticky-header__bar` | `padding: 12px 16px`                    | `padding: 12px 24px`                              |

## Loading state

En modo edición, mientras `loading()` es true:

- Mostrar `p-skeleton height="44px"` para el campo nombre.
- Mostrar `p-skeleton height="64px"` para la cuadrícula de intervalos.
- El sticky header es visible pero el botón guardar está deshabilitado hasta que `loading()` sea false.

En error de carga: `p-toast severity="error"` con `i18n: 'library.scale_type.load_error'` + `navigateBack()`.

## Empty states

No aplica (sin listas en el formulario).

## CSS classes

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px);
  z-index: 99;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.sticky-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  gap: 16px;
}
.page-title {
  flex: 1;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--text-color);
  margin: 0;
  text-align: center;
}
.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
  max-width: 640px;
  margin: 0 auto;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
/* Cuadrícula cromática */
.interval-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
}
.interval-btn {
  height: 40px;
  padding: 0 2px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.75rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
  text-align: center;
  user-select: none;
}
.interval-btn:hover:not(.interval-btn--active):not(:disabled) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.interval-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 20%, transparent);
  color: var(--primary-color);
}
/* La tónica (C) tiene apariencia especial y no se puede desactivar */
.interval-btn--root {
  border-color: var(--primary-color);
  background: var(--primary-color);
  color: var(--primary-color-text);
  cursor: not-allowed;
  opacity: 1;
}
.interval-btn--root:disabled {
  opacity: 1;
}
/* Preview */
.interval-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface-ground);
  border-radius: 6px;
  border: 1px solid var(--surface-border);
  flex-wrap: wrap;
  margin-top: 4px;
}
.interval-preview__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  flex-shrink: 0;
}
.interval-preview__notes {
  flex: 1;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color);
  font-family: 'Courier New', monospace;
  letter-spacing: 0.05em;
}
.interval-preview__count {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .sticky-header__bar {
    padding: 12px 16px;
  }
  .page-content {
    padding: 16px;
    max-width: 100%;
  }
  .interval-grid {
    grid-template-columns: repeat(6, 1fr);
  }
}
```

## i18n keys

| Key                                    | Spanish                               |
| -------------------------------------- | ------------------------------------- |
| `library.scale_type.new_title`         | Nuevo tipo de escala                  |
| `library.scale_type.edit_title`        | Editar tipo de escala                 |
| `library.scale_type.section.info`      | Información                           |
| `library.scale_type.field.name`        | Nombre                                |
| `library.scale_type.field.intervals`   | Intervalos                            |
| `library.scale_type.intervals_preview` | Escala desde C:                       |
| `library.scale_type.notes_label`       | notas                                 |
| `library.scale_type.load_error`        | Error al cargar el tipo de escala     |
| `library.scale_type.create_error`      | Error al guardar el tipo de escala    |
| `library.scale_type.update_error`      | Error al actualizar el tipo de escala |
| `action.save`                          | Guardar                               |
| `action.back`                          | Volver                                |

## Validation

| Key                                   | fieldId         | Condición                                                                           |
| ------------------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| `validation.scale_type.name_required` | `field-name`    | `form.controls.name.value` es vacío o solo espacios                                 |
| `validation.scale_type.intervals_min` | `interval-grid` | `form.controls.intervals.value.length < 2` (menos de 2 notas, incluyendo la tónica) |
