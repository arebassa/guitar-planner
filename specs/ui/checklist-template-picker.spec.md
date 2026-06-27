# ChecklistTemplatePickerComponent

## Metadata

- **Type**: dialog (component)
- **Selector**: `app-checklist-template-picker`
- **File**: `frontend/src/app/infrastructure/shared/checklist-template-picker.component.ts`
- **Triggered from**: `app-criteria-list-field` — botón "Importar plantilla" (ver § Integración con criteria-list-field)

## Purpose

Dialog modal que permite seleccionar una ChecklistTemplate existente para importar sus ítems en un `app-criteria-list-field`. El modelo es de copia: los ítems se copian en el campo destino sin ningún vínculo con la plantilla original.

## Inputs / Outputs

```ts
visible = input.required<boolean>()
// Controla si el dialog está abierto. Wired desde el padre con [(visible)].

visibleChange = output<boolean>()
// Emitido al cerrar el dialog (por botón Cancelar, por aspa o tras importar).

imported = output<string[]>()
// Emitido con el array de ítems copiados cuando el usuario confirma la importación.
```

## State (interno)

- `allTemplates = signal<ChecklistTemplate[]>([])` — lista completa cargada de la API al inicio
- `loading = signal(false)`
- `loadError = signal(false)`
- `searchQuery = signal('')` — filtro por nombre en tiempo real
- `selectedTemplate = signal<ChecklistTemplate | null>(null)` — plantilla seleccionada en el paso actual
- `filteredTemplates = computed<ChecklistTemplate[]>(...)` — `allTemplates()` filtrado por `searchQuery()`
- `checklistTemplateService = inject(ChecklistTemplateService)`
- `messageService = inject(MessageService)`

## Template

```
p-dialog
  [visible]: visible()
  (visibleChange): onDialogVisibilityChange($event)
  [header]: 'library.checklist_template.picker.title' | translate
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '560px', maxWidth: '95vw' }
  [contentStyle]: { maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }

  // Búsqueda
  div.picker-search
    input pInputText class="search-input"
      [placeholder]="'library.checklist_template.picker.search_placeholder' | translate"
      [ngModel]="searchQuery()"
      (ngModelChange)="searchQuery.set($event)"

  // Cargando
  @if loading()
    div.picker-skeletons
      p-skeleton height="80px" styleClass="w-full"
      p-skeleton height="80px" styleClass="w-full"
      p-skeleton height="80px" styleClass="w-full"

  // Error de carga
  @else if loadError()
    p-message severity="error"
      [text]: 'library.checklist_template.picker.load_error' | translate

  // Sin resultados
  @else if filteredTemplates().length === 0
    p-message severity="info"
      [text]: allTemplates().length === 0
        ? ('library.checklist_template.picker.empty' | translate)
        : ('library.checklist_template.picker.empty_filtered' | translate)

  // Lista de plantillas
  @else
    div.template-cards
      @for template of filteredTemplates(); track template.id
        button.template-card type="button"
          [class.template-card--selected]="selectedTemplate()?.id === template.id"
          (click): selectTemplate(template)

          div.template-card__header
            span.template-card__name → template.name
            @if template.tags.length > 0
              div.template-card__tags
                @for tag of template.tags; track tag
                  span.template-tag → tag

          ul.template-card__preview
            @for item of template.items; track $index
              li → item

  // Footer (via ng-template)
  ng-template #footer
    p-button [text] severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): close()
    p-button
      [label]: 'library.checklist_template.picker.import' | translate
      [disabled]: selectedTemplate() === null
      (onClick): importTemplate()
```

## Interactions

- **ngOnInit()**: llama `loadTemplates()`.

- **loadTemplates()**:
  `loading.set(true)`. `ChecklistTemplateService.getAll()` → `allTemplates.set(data)`. `loading.set(false)`.
  En error: `loading.set(false); loadError.set(true)`.

- **filteredTemplates** (computed):
  Si `searchQuery().trim()` está vacío → retorna `allTemplates()`.
  Si no → `allTemplates().filter(t => t.name.toLowerCase().includes(searchQuery().toLowerCase().trim()))`.

- **selectTemplate(template)**:
  Si `selectedTemplate()?.id === template.id` → `selectedTemplate.set(null)` (deselecciona).
  Si no → `selectedTemplate.set(template)`.

- **importTemplate()**:
  Si `selectedTemplate()` es `null` → no-op.
  `imported.emit([...selectedTemplate()!.items])`.
  Llama `close()`.

- **close()**:
  `searchQuery.set('')`. `selectedTemplate.set(null)`. `visibleChange.emit(false)`.

- **onDialogVisibilityChange(value: boolean)**:
  Si `value === false` → llama `close()`. Si `true` → `visibleChange.emit(true)` (no debería ocurrir desde PrimeNG).

## Integración con criteria-list-field

El componente `app-criteria-list-field` incluye este dialog directamente en su template. Los cambios necesarios en `specs/ui/criteria-list-field.spec.md` son:

**State adicional:**

```ts
showPicker = signal(false)
```

**Template adicional** (al final de `div.criteria-list-field`, después del botón "+ Añadir criterio"):

```
p-button [text] severity="secondary" icon="pi pi-download"
  [label]: 'exercise.criterion.checklist.import_template' | translate
  (onClick): showPicker.set(true)

app-checklist-template-picker
  [(visible)]: showPicker
  (imported): onTemplateImported($event)
```

**Interaction adicional:**

```ts
onTemplateImported(items: string[]): void {
  this.items.set([...items])
  this.onChange(this.items())
}
```

**i18n adicional:**
| `exercise.criterion.checklist.import_template` | Importar plantilla |

## Layout

### Dialog

Ancho: `560px` en escritorio, `95vw` en móvil. Modal. No arrastrable.

El `[contentStyle]` de PrimeNG controla el área de contenido: `maxHeight: 60vh; overflowY: auto`.

### Búsqueda

`.picker-search`: `width: 100%` — ocupa todo el ancho del dialog.

### Lista de plantillas

`.template-cards`: `display: flex; flex-direction: column; gap: 8px`.

Cada `.template-card`: botón de ancho completo, columna, con header (nombre + tags) y preview de ítems.

### Footer

Fila con `gap: 8px; justify-content: flex-end`. Botón "Cancelar" ghost a la izquierda, "Importar" primario a la derecha.

## Responsive

| Elemento          | Móvil (< 480px) | Escritorio (≥ 480px) |
| ----------------- | --------------- | -------------------- |
| Ancho del dialog  | `95vw`          | `560px`              |
| `.template-cards` | columna única   | columna única        |
| Footer buttons    | ancho completo  | ancho automático     |

## Loading state

`@if loading()` muestra 3 `p-skeleton height="80px" styleClass="w-full"` apilados.

Error: `p-message severity="error"` con `'library.checklist_template.picker.load_error'`.

## Empty states

- **Sin plantillas en la API**: `p-message severity="info"` con `'library.checklist_template.picker.empty'`.
- **Sin resultados tras buscar**: `p-message severity="info"` con `'library.checklist_template.picker.empty_filtered'`.

## CSS classes (component-scoped)

```css
.picker-search {
  width: 100%;
}

.picker-search .search-input {
  width: 100%;
}

.picker-skeletons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.template-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.template-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  cursor: pointer;
  width: 100%;
  text-align: left;
  font-family: inherit;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.template-card:hover:not(.template-card--selected) {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}

.template-card--selected {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
}

.template-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.template-card__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  line-height: 1.3;
}

.template-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.template-tag {
  font-size: 11px;
  border-radius: 10px;
  padding: 1px 8px;
  background: var(--surface-card);
  border: 1px solid var(--surface-border);
  color: var(--text-color-secondary);
}

.template-card__preview {
  margin: 0;
  padding-left: 16px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  line-height: 1.6;
}

@media (max-width: 479px) {
  .template-card {
    border-radius: 6px;
  }
}
```

## i18n keys

| Key                                                    | Spanish                                          |
| ------------------------------------------------------ | ------------------------------------------------ |
| `library.checklist_template.picker.title`              | Importar plantilla de criterios                  |
| `library.checklist_template.picker.search_placeholder` | Buscar plantilla...                              |
| `library.checklist_template.picker.import`             | Importar                                         |
| `library.checklist_template.picker.load_error`         | Error al cargar las plantillas                   |
| `library.checklist_template.picker.empty`              | No hay plantillas disponibles todavía.           |
| `library.checklist_template.picker.empty_filtered`     | No hay plantillas que coincidan con la búsqueda. |
| `action.cancel`                                        | Cancelar                                         |
| `exercise.criterion.checklist.import_template`         | Importar plantilla                               |
