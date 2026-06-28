# ChecklistTemplateFormPage

## Metadata

- **Type**: page-form
- **Selector**: `app-checklist-template-form-page`
- **File**: `frontend/src/app/infrastructure/library/checklist-template-form-page.component.ts`
- **Routes**: `/library/checklist-templates/new` (crear) · `/library/checklist-templates/:id/edit` (editar)

## Purpose

Formulario de creación y edición de plantillas de criterios reutilizables. Permite definir nombre, descripción opcional, tags libres con autocompletado y la lista de ítems de criterio.

## State

- `loading = signal(false)` — true mientras carga en modo edición
- `loadError = signal(false)` — true si falla la carga en modo edición
- `isEditMode = signal(false)` — true si hay `:id` en la ruta
- `templateId = signal<string | null>(null)` — ID extraído de la ruta en modo edición
- `allTags = signal<string[]>([])` — todos los tags existentes en la biblioteca para autocompletado
- `tagSuggestions = signal<string[]>([])` — subconjunto de `allTags` filtrado por la búsqueda activa
- `tagsBuffer = signal<string[]>([])` — copia local de tags sincronizada con `form.controls.tags`; se usa en ngModel de p-autocomplete para evitar problemas CVA con [multiple]
- `isTouched = signal(false)` — true desde el primer cambio en el formulario
- `form = new FormGroup({ name, description, tags, items })`
- `_formStatus = toSignal(form.statusChanges, { initialValue: form.status })` — señal derivada del observable de estado del formulario, usada como dependencia en `pendingValidations` para forzar reevaluación cuando el CVA actualiza un control (e.g. tras importar plantilla)
- `pendingValidations = computed<ValidationItem[]>(...)` — ítems de validación pendientes; depende de `_formStatus()`
- `checklistTemplateService = inject(ChecklistTemplateService)`
- `router = inject(Router)`
- `route = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`

### Form controls

| Control       | Type                          | Validators                              |
| ------------- | ----------------------------- | --------------------------------------- |
| `name`        | `FormControl<string>`         | `required`, `minLength(1)`, nonNullable |
| `description` | `FormControl<string \| null>` | none                                    |
| `tags`        | `FormControl<string[]>`       | none, nonNullable, default `[]`         |
| `items`       | `FormControl<string[]>`       | `itemsNotEmpty` custom, nonNullable     |

`itemsNotEmpty`: validador personalizado que retorna `{ itemsEmpty: true }` si `control.value.every(s => s.trim().length === 0)`; retorna `null` si al menos un ítem tiene texto.

## Template

```
p-toast

// Sticky header
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()

    h1.sticky-header__title
      @if isEditMode()
        → 'library.checklist_template.edit_title' | translate
      @else
        → 'library.checklist_template.new_title' | translate

    span [pTooltip]="(pendingValidations()[0]?.key ?? '') | translate" tooltipPosition="top"
      p-button [label]="'action.save' | translate"
        [disabled]="form.invalid"
        (onClick): onSave()

  @if isTouched() && form.invalid
    app-validation-summary [items]: pendingValidations()

@if loading()
  div.page-content
    p-skeleton height="56px" styleClass="w-full"
    p-skeleton height="120px" styleClass="w-full"
    p-skeleton height="56px" styleClass="w-full"
    p-skeleton height="200px" styleClass="w-full"

@else if loadError()
  div.page-content
    p-message severity="error"
      [text]: 'library.checklist_template.load_error' | translate

@else
  div.page-content

    // SECCIÓN 1 — Información básica
    p-card
      ng-template #header
        span → 'library.checklist_template.section.info' | translate

      div.fields-col

        // Nombre (requerido)
        div.field
          label for="field-name" → 'library.checklist_template.field.name' | translate
          input pInputText id="field-name"
            [formControl]: form.controls.name
            (blur): isTouched.set(true)

        // Descripción (opcional)
        div.field
          label for="field-description"
            → 'library.checklist_template.field.description' | translate
            span.optional-label → ' (' + ('form.optional' | translate) + ')'
          p-editor id="field-description"
            [formControl]: form.controls.description
            [style]: { height: '120px' }
            ng-template#header → toolbar completo (ver DESIGN.md § Rich text fields)

        // Tags (opcional) — usa ngModel para compatibilidad con p-autocomplete multiple
        div.field
          label for="field-tags"
            → 'library.checklist_template.field.tags' | translate
            span.optional-label → ' (' + ('form.optional' | translate) + ')'
          p-autocomplete id="field-tags"
            [ngModel]="tagsBuffer()"
            (ngModelChange)="onTagsChange($event)"
            [ngModelOptions]="{ standalone: true }"
            [multiple]="true"
            [forceSelection]="false"
            [suggestions]="tagSuggestions()"
            (completeMethod): filterTags($event)
            [placeholder]="'library.checklist_template.field.tags_placeholder' | translate"
            styleClass="w-full"

    // SECCIÓN 2 — Criterios
    p-card
      ng-template #header
        span → 'library.checklist_template.section.items' | translate

      app-criteria-list-field
        [formControl]: form.controls.items
```

## Interactions

- **ngOnInit()**:
  1. Extrae `id` de `route.snapshot.paramMap.get('id')`. Si existe: `templateId.set(id)`, `isEditMode.set(true)`.
  2. Carga en paralelo: `ChecklistTemplateService.getTags()` → `allTags.set(sorted)`. Si `isEditMode()`: `loadTemplate(id)`.
  3. Suscribe a `form.valueChanges.pipe(take(1))` → `isTouched.set(true)`.

- **loadTemplate(id)**:
  `loading.set(true)`. `ChecklistTemplateService.getById(id)` → `form.setValue({ name, description, tags, items })`. `loading.set(false)`. En error: `loading.set(false); loadError.set(true)`.

- **filterTags(event: AutoCompleteCompleteEvent)**:
  Incluye siempre el texto tecleado como primera sugerencia si no coincide exactamente con ningún tag existente, para permitir crear tags nuevos pulsando Enter:

  ```ts
  const q = event.query.trim()
  const ql = q.toLowerCase()
  const existing = q
    ? this.allTags().filter((t) => t.toLowerCase().includes(ql))
    : [...this.allTags()]
  const suggestions =
    q && !existing.some((t) => t.toLowerCase() === ql) ? [q, ...existing] : existing
  this.tagSuggestions.set(suggestions)
  ```

- **onTagsChange(tags: string[])**: sincroniza `tagsBuffer` y `form.controls.tags`:

  ```ts
  this.tagsBuffer.set(tags)
  this.form.controls.tags.setValue(tags)
  ```

- **navigateBack()**: `router.navigate(['/library/checklist-templates'])`.

- **onSave()**:
  Si `form.invalid` → no-op.
  Construye payload:

  ```ts
  {
    name: form.controls.name.value.trim(),
    description: editorValue(form.controls.description.value),
    tags: form.controls.tags.value,
    items: form.controls.items.value.map(s => s.trim()).filter(s => s.length > 0),
  }
  ```

  (`editorValue()` normaliza `<p><br></p>` a `null` — ver DESIGN.md § Rich text fields.)

  Edición: `ChecklistTemplateService.update(templateId()!, payload)` → `router.navigate(['/library/checklist-templates'])`.
  Creación: `ChecklistTemplateService.create(payload)` → `router.navigate(['/library/checklist-templates'])`.
  En error: `p-toast severity="error"` con `i18n: 'library.checklist_template.save_error'`.

- **pendingValidations** (computed):
  ```ts
  const items: ValidationItem[] = []
  if (!form.controls.name.value?.trim())
    items.push({ key: 'validation.checklist_template.name_required', fieldId: 'field-name' })
  if (form.controls.items.errors?.['itemsEmpty'])
    items.push({ key: 'validation.checklist_template.items_required', fieldId: null })
  return items
  ```

## Layout

### Page structure

Columna única centrada. `div.page-content`: `max-width: 960px; margin: 0 auto; display: flex; flex-direction: column; gap: 24px; padding: 24px;`

### Sticky header

`div.sticky-header`: `position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15);`

`div.sticky-header__bar`: fila `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px;`

### Secciones

Cada `p-card` tiene padding interno de 24px. El `div.fields-col` dentro: `display: flex; flex-direction: column; gap: 16px;`.

### Campo `app-criteria-list-field`

Ocupa el ancho completo del card (sin columnas). Se comporta como el resto de campos de la sección.

## Responsive

| Element               | Mobile (< 768px)     | Desktop (≥ 768px)    |
| --------------------- | -------------------- | -------------------- |
| `.page-content`       | `padding: 16px`      | `padding: 24px`      |
| Campos del formulario | `width: 100%`        | `width: 100%`        |
| `.sticky-header__bar` | `padding: 12px 16px` | `padding: 12px 24px` |

## Loading state

En modo edición, mientras `loading()` es true: 4 `p-skeleton` en columna dentro de `.page-content` (altura 56px, 120px, 56px, 200px).

En error de carga: `p-message severity="error"` con `'library.checklist_template.load_error'` dentro de `.page-content`.

## Empty states

El campo `app-criteria-list-field` siempre tiene al menos un ítem vacío — no tiene estado vacío propio.

## CSS classes (component-scoped)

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

.sticky-header__title {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 700;
  flex: 1;
}

.page-content {
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
}

.fields-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
}

.optional-label {
  font-weight: 400;
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }

  .sticky-header__bar {
    padding: 12px 16px;
  }
}
```

## i18n keys

| Key                                                 | Spanish                                      |
| --------------------------------------------------- | -------------------------------------------- |
| `library.checklist_template.new_title`              | Nueva plantilla de criterios                 |
| `library.checklist_template.edit_title`             | Editar plantilla de criterios                |
| `library.checklist_template.load_error`             | Error al cargar la plantilla                 |
| `library.checklist_template.save_error`             | Error al guardar la plantilla                |
| `library.checklist_template.section.info`           | Información                                  |
| `library.checklist_template.section.items`          | Criterios                                    |
| `library.checklist_template.field.name`             | Nombre                                       |
| `library.checklist_template.field.description`      | Descripción                                  |
| `library.checklist_template.field.tags`             | Tags                                         |
| `library.checklist_template.field.tags_placeholder` | Añadir tag...                                |
| `validation.checklist_template.name_required`       | El nombre es obligatorio                     |
| `validation.checklist_template.items_required`      | La plantilla debe tener al menos un criterio |
| `action.save`                                       | Guardar                                      |
| `action.back`                                       | Volver                                       |
| `form.optional`                                     | opcional                                     |

## Validation

Items para `<app-validation-summary>`. Visible cuando `isTouched() && form.invalid`:

- `{ key: 'validation.checklist_template.name_required', fieldId: 'field-name' }` — cuando `form.controls.name.value?.trim()` está vacío
- `{ key: 'validation.checklist_template.items_required', fieldId: null }` — cuando `form.controls.items.errors?.['itemsEmpty']` es true
