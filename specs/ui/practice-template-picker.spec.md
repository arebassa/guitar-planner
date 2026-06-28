# PracticeTemplatePickerComponent

## Metadata

- **Type**: dialog (component)
- **Selector**: `app-practice-template-picker`
- **File**: `frontend/src/app/infrastructure/shared/practice-template-picker.component.ts`
- **Triggered from**: bulk-generate-dialog, single-date-generate-dialog

## Purpose

Dialog modal que permite seleccionar una PracticeTemplate existente. Muestra las plantillas como tarjetas con nombre, duración y lista de bloques. Soporta búsqueda por nombre y filtro por duración. Al confirmar, emite la plantilla seleccionada completa.

## Domain types (reference)

```ts
// from frontend/src/app/domain/template.ts
interface Block {
  id: string
  categoryId: string
  categoryName: string
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

interface PracticeTemplate {
  id: string
  name: string
  description: string | null
  totalDurationMinutes: number
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises: number | null
  archived: boolean
  blocks: Block[]
}
```

## Inputs / Outputs

```ts
visible = input.required<boolean>()
// Controla si el dialog está abierto. Wired desde el padre con [(visible)].

visibleChange = output<boolean>()
// Emitido al cerrar el dialog (Cancelar, aspa, o tras seleccionar).

selected = output<PracticeTemplate>()
// Emitido con la plantilla completa cuando el usuario confirma la selección.
```

## State (interno)

- `allTemplates = signal<PracticeTemplate[]>([])` — lista completa cargada al abrir
- `loading = signal(false)`
- `loadError = signal(false)`
- `searchQuery = signal('')` — filtro por nombre en tiempo real
- `selectedDurations = signal<Set<number>>(new Set())` — duraciones activas en el filtro de chips
- `selectedTemplate = signal<PracticeTemplate | null>(null)` — plantilla seleccionada
- `availableDurations = computed<number[]>(...)` — duraciones únicas de `allTemplates()`, ordenadas ascendente
- `filteredTemplates = computed<PracticeTemplate[]>(...)` — `allTemplates()` filtrado por `searchQuery()` y `selectedDurations()`
- `templateService = inject(TemplateService)`
- `messageService = inject(MessageService)`

## Template

```
p-dialog
  [visible]: visible()
  (visibleChange): onDialogVisibilityChange($event)
  [header]: 'practice_template.picker.title' | translate
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '600px', maxWidth: '95vw' }
  [contentStyle]: { maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }

  // Búsqueda
  div.picker-search
    input pInputText class="search-input"
      [placeholder]: 'practice_template.picker.search_placeholder' | translate
      [ngModel]: searchQuery()
      (ngModelChange): searchQuery.set($event)

  // Filtro por duración
  @if availableDurations().length > 1
    div.duration-filter
      @for dur of availableDurations(); track dur
        button.duration-chip type="button"
          [class.duration-chip--active]: selectedDurations().has(dur)
          (click): toggleDuration(dur)
          → dur + ' min'

  // Cargando
  @if loading()
    div.picker-skeletons
      p-skeleton height="100px" styleClass="w-full"
      p-skeleton height="100px" styleClass="w-full"
      p-skeleton height="100px" styleClass="w-full"

  // Error de carga
  @else if loadError()
    p-message severity="error"
      [text]: 'practice_template.picker.load_error' | translate

  // Sin resultados
  @else if filteredTemplates().length === 0
    p-message severity="info"
      [text]: allTemplates().length === 0
        ? ('practice_template.picker.empty' | translate)
        : ('practice_template.picker.empty_filtered' | translate)

  // Lista de plantillas
  @else
    div.template-cards
      @for template of filteredTemplates(); track template.id
        button.template-card type="button"
          [class.template-card--selected]: selectedTemplate()?.id === template.id
          (click): selectTemplate(template)

          div.template-card__header
            span.template-card__name → template.name
            p-tag class="duration-badge"
              [value]: template.totalDurationMinutes + ' min'
              severity="secondary"

          ul.template-card__blocks
            @for block of template.blocks | sortBy:'order'; track block.id
              li → block.categoryName + ' — ' + block.durationPercent + '%'

  // Footer
  ng-template #footer
    p-button [text] severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): close()
    p-button
      [label]: 'practice_template.picker.select' | translate
      [disabled]: selectedTemplate() === null
      (onClick): confirmSelection()
```

## Interactions

- **ngOnInit()**: llama `loadTemplates()`.

- **loadTemplates()**:
  `loading.set(true); loadError.set(false)`.
  `TemplateService.getAll()` → `allTemplates.set(data)`. `loading.set(false)`.
  En error: `loading.set(false); loadError.set(true)`.

- **availableDurations** (computed):
  `[...new Set(allTemplates().map(t => t.totalDurationMinutes))].sort((a, b) => a - b)`.

- **filteredTemplates** (computed):
  1. Filtra por `selectedDurations()`: si `selectedDurations().size > 0`, solo templates cuya `totalDurationMinutes` esté en el Set.
  2. Filtra por `searchQuery()`: si no está vacío, solo templates cuyo `name.toLowerCase()` contenga `searchQuery().toLowerCase().trim()`.

- **toggleDuration(dur: number)**:
  Si `selectedDurations().has(dur)` → quita (crea nuevo Set sin ese valor).
  Si no → añade (crea nuevo Set con ese valor).
  `selectedDurations.set(newSet)`.

- **selectTemplate(template)**:
  Si `selectedTemplate()?.id === template.id` → `selectedTemplate.set(null)` (deselecciona).
  Si no → `selectedTemplate.set(template)`.

- **confirmSelection()**:
  Si `selectedTemplate()` es `null` → no-op.
  `selected.emit(selectedTemplate()!)`.
  Llama `close()`.

- **close()**:
  `searchQuery.set('')`. `selectedDurations.set(new Set())`. `selectedTemplate.set(null)`. `visibleChange.emit(false)`.

- **onDialogVisibilityChange(value: boolean)**:
  Si `value === false` → llama `close()`. Si `true` → `visibleChange.emit(true)`.

## Layout

### Dialog

Ancho: `600px` en escritorio, `95vw` en móvil. Modal. No arrastrable.

`[contentStyle]` controla el área de contenido: `maxHeight: 60vh; overflowY: auto; display: flex; flexDirection: column; gap: 12px`.

### Búsqueda

`.picker-search`: `width: 100%`. La input ocupa todo el ancho.

### Filtro de duración

`.duration-filter`: `display: flex; flex-wrap: wrap; gap: 8px`. Solo visible cuando hay más de una duración disponible.

Cada `.duration-chip`: botón estilizado como chip. Estado activo (`.duration-chip--active`) con borde y fondo del color primario.

### Lista de plantillas

`.template-cards`: `display: flex; flex-direction: column; gap: 8px`.

Cada `.template-card`: botón ancho completo. Columna con header (nombre + badge de duración) y lista de bloques.

`.template-card__header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 8px`.

`.template-card__blocks`: lista `<ul>` con `li` por bloque, en texto secundario pequeño.

### Footer

Fila con `gap: 8px; justify-content: flex-end`. Botón "Cancelar" ghost a la izquierda, "Seleccionar" primario a la derecha.

## Responsive

| Elemento           | Móvil (< 480px) | Escritorio (≥ 480px) |
| ------------------ | --------------- | -------------------- |
| Ancho del dialog   | `95vw`          | `600px`              |
| `.duration-filter` | wrap en 2 filas | fila única           |
| `.template-card`   | columna única   | columna única        |
| Footer buttons     | ancho completo  | ancho automático     |

## Loading state

`@if loading()` muestra 3 `p-skeleton height="100px" styleClass="w-full"` apilados.

Error: `p-message severity="error"` con `'practice_template.picker.load_error'`.

## Empty states

- **Sin plantillas en la API**: `p-message severity="info"` con `'practice_template.picker.empty'`.
- **Sin resultados tras filtrar**: `p-message severity="info"` con `'practice_template.picker.empty_filtered'`.

## CSS classes (component-scoped)

```css
.picker-search {
  width: 100%;
}

.picker-search .search-input {
  width: 100%;
}

.duration-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.duration-chip {
  padding: 4px 14px;
  border-radius: 16px;
  border: 1px solid var(--surface-border);
  background: var(--surface-ground);
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.duration-chip:hover:not(.duration-chip--active) {
  border-color: var(--primary-color);
  color: var(--text-color);
}

.duration-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
  font-weight: 600;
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

.template-card__blocks {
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

| Key                                           | Spanish                                             |
| --------------------------------------------- | --------------------------------------------------- |
| `practice_template.picker.title`              | Seleccionar plantilla                               |
| `practice_template.picker.search_placeholder` | Buscar plantilla...                                 |
| `practice_template.picker.select`             | Seleccionar                                         |
| `practice_template.picker.load_error`         | Error al cargar las plantillas                      |
| `practice_template.picker.empty`              | No hay plantillas disponibles todavía.              |
| `practice_template.picker.empty_filtered`     | Ninguna plantilla coincide con los filtros activos. |
| `action.cancel`                               | Cancelar                                            |
