# LibraryScaleFormPage

## Metadata

- **Type**: page
- **Selector**: `app-library-scale-form-page`
- **File**: `frontend/src/app/infrastructure/library/library-scale-form-page.component.ts`
- **Route (create)**: `/library/scales/new`
- **Route (edit)**: `/library/scales/:id/edit`

## Purpose

Formulario para crear y editar una Escala. El usuario selecciona una raíz (nota cromática) y un ScaleType; el nombre se deriva automáticamente como "{root} {scaleTypeName}". Las digitaciones (ScaleFingerings) no se gestionan aquí — se gestionan en la página de detalle tras guardar.

## State

- `scale = signal<Scale | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.scale() !== null)`
- `loading = signal(false)` — true durante carga en modo edición
- `allScaleTypes = signal<ScaleType[]>([])` — tipos disponibles para el picker
- `form: FormGroup` con controles:
  - `root: FormControl<string>` — requerido; una de las 12 notas cromáticas (sostenidos)
  - `scaleTypeId: FormControl<string>` — requerido; ID de un ScaleType existente
- `isTouched = signal(false)` — true tras la primera interacción del usuario
- `pendingValidations = computed<ValidationItem[]>(...)` — items del validation summary
- `derivedName = computed<string>(...)` — "{root} {scaleTypeName}" calculado en tiempo real
- `scaleService = inject(ScaleService)`
- `scaleTypeService = inject(ScaleTypeService)`
- `router = inject(Router)`
- `activatedRoute = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const CHROMATIC_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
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
        → 'library.scale.edit_title' | translate
      @else
        → 'library.scale.new_title' | translate

    p-button severity="primary"
      [label]: 'action.save' | translate
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  @if isTouched() && form.invalid
    app-validation-summary
      [items]: pendingValidations()
```

### Sección — Identidad de la escala [formGroup]="form"

```
p-card
  header: → 'library.scale.section.identity' | translate

  div.page-content

    // Nombre derivado (solo lectura) — visible si hay root + scaleTypeId seleccionados
    @if derivedName()
      div.derived-name-preview
        span.derived-name-preview__label → 'library.scale.field.name_preview' | translate
        span.derived-name-preview__value → derivedName()

    // Raíz — botones de toggle en grid
    div.field
      label.field-label for="root-grid"
        → 'library.scale.field.root' | translate
      div.root-grid id="root-grid"
        @for root of chromaticRoots; track root
          button.root-btn type="button"
            [class.root-btn--active]="form.controls.root.value === root"
            [attr.aria-pressed]="form.controls.root.value === root"
            (click): selectRoot(root)
            → root

    // Tipo de escala — select + enlace a /library/scale-types
    div.field
      label.field-label for="field-scale-type"
        → 'library.scale.field.scale_type' | translate
      div.scale-type-picker-row
        p-select id="field-scale-type"
          [options]="allScaleTypes()"
          [formControl]="form.controls.scaleTypeId"
          optionLabel="name"
          optionValue="id"
          [placeholder]="'library.scale.field.scale_type_placeholder' | translate"
          (onChange): isTouched.set(true)
          styleClass="scale-type-select"
        p-button [text] severity="secondary" icon="pi pi-external-link"
          [ariaLabel]: 'library.scale.manage_scale_types' | translate
          [pTooltip]: 'library.scale.manage_scale_types' | translate
          tooltipPosition="top"
          (onClick): router.navigate(['/library/scale-types'])
```

## Interactions

- **ngOnInit**:
  1. Carga `ScaleTypeService.getAll()` → `allScaleTypes.set(result)`. En error: `p-toast severity="error"` con `i18n: 'library.scale.load_scale_types_error'`.
  2. En modo edición (`:id` en la ruta): `loading.set(true)` → `ScaleService.getById(id)` → `scale.set(result)` → `patchForm(result)` → `loading.set(false)`. En error: `p-toast severity="error"` con `i18n: 'library.scale.load_error'` + `navigateBack()`.

- **patchForm(scale)**: `form.patchValue({ root: scale.root, scaleTypeId: scale.scaleTypeId })`. No llama `isTouched.set(true)`.

- **derivedName** (computed):

  ```ts
  const root = form.controls.root.value
  const stId = form.controls.scaleTypeId.value
  const st = allScaleTypes().find((s) => s.id === stId)
  return root && st ? `${root} ${st.name}` : ''
  ```

- **selectRoot(root)**: `form.controls.root.setValue(root)` + `isTouched.set(true)`.

- **navigateBack()**: `router.navigate(['/library/scales'])`.

- **onSave()**:
  - Si `form.invalid` → no hace nada.
  - Construye `payload = { root: form.controls.root.value, scaleTypeId: form.controls.scaleTypeId.value }`.
  - Modo creación: `ScaleService.create(payload)` → navega a `/library/scales/${newScale.id}` (página de detalle). En error: `p-toast severity="error"` con `i18n: 'library.scale.create_error'`.
  - Modo edición: `ScaleService.update(id, payload)` → navega a `/library/scales/${id}`. En error: `p-toast severity="error"` con `i18n: 'library.scale.update_error'`.

## Layout

Columna única centrada. `max-width: 560px`. `padding: 24px` desktop, `16px` móvil.

```
div.sticky-header
div.page-content          // max-width: 560px; margin: 0 auto
  p-card
    div.derived-name-preview   // full-width; visible cuando derivedName() !== ''
    div.field                  // root grid — full-width
    div.field                  // scale-type picker — full-width
```

### Scale-type picker row

`display: flex; align-items: center; gap: 8px;` — el `p-select` crece (`flex: 1`), el botón de enlace es fijo.

## Responsive

| Elemento              | Móvil (< 768px)                         | Escritorio (≥ 768px)                              |
| --------------------- | --------------------------------------- | ------------------------------------------------- |
| `.page-content`       | `padding: 16px; max-width: 100%`        | `padding: 24px; max-width: 560px; margin: 0 auto` |
| `.root-grid`          | `grid-template-columns: repeat(6, 1fr)` | `grid-template-columns: repeat(12, 1fr)`          |
| `.sticky-header__bar` | `padding: 12px 16px`                    | `padding: 12px 24px`                              |

## Loading state

En modo edición con `loading()` true:

- `p-skeleton height="52px"` bajo la sección de nombre derivado.
- `p-skeleton height="52px"` para el root grid.
- `p-skeleton height="44px"` para el picker de tipo.

Error de carga: `p-toast severity="error"` + `navigateBack()`.

## Empty states

No aplica (sin listas en este formulario).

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
  max-width: 560px;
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
/* Nombre derivado — preview */
.derived-name-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: color-mix(in srgb, var(--primary-color) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
  border-radius: 6px;
}
.derived-name-preview__label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  white-space: nowrap;
}
.derived-name-preview__value {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--primary-color);
}
/* Root grid */
.root-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
}
.root-btn {
  height: 36px;
  padding: 0 2px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
  text-align: center;
}
.root-btn:hover:not(.root-btn--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.root-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 20%, transparent);
  color: var(--primary-color);
}
/* Scale-type picker row */
.scale-type-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.scale-type-select {
  flex: 1;
}

@media (max-width: 767px) {
  .sticky-header__bar {
    padding: 12px 16px;
  }
  .page-content {
    padding: 16px;
    max-width: 100%;
  }
  .root-grid {
    grid-template-columns: repeat(6, 1fr);
  }
}
```

## i18n keys

| Key                                          | Spanish                             |
| -------------------------------------------- | ----------------------------------- |
| `library.scale.new_title`                    | Nueva escala                        |
| `library.scale.edit_title`                   | Editar escala                       |
| `library.scale.section.identity`             | Identidad de la escala              |
| `library.scale.field.name_preview`           | Nombre:                             |
| `library.scale.field.root`                   | Raíz                                |
| `library.scale.field.scale_type`             | Tipo de escala                      |
| `library.scale.field.scale_type_placeholder` | Selecciona un tipo de escala        |
| `library.scale.manage_scale_types`           | Gestionar tipos de escala           |
| `library.scale.load_error`                   | Error al cargar la escala           |
| `library.scale.load_scale_types_error`       | Error al cargar los tipos de escala |
| `library.scale.create_error`                 | Error al guardar la escala          |
| `library.scale.update_error`                 | Error al actualizar la escala       |
| `action.save`                                | Guardar                             |
| `action.back`                                | Volver                              |

## Validation

| Key                                    | fieldId            | Condición                                         |
| -------------------------------------- | ------------------ | ------------------------------------------------- |
| `validation.scale.root_required`       | `root-grid`        | `form.controls.root.value` es null o vacío        |
| `validation.scale.scale_type_required` | `field-scale-type` | `form.controls.scaleTypeId.value` es null o vacío |
