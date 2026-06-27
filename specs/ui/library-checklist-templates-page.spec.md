# LibraryChecklistTemplatesPage

## Metadata

- **Type**: page
- **Selector**: `app-library-checklist-templates-page`
- **File**: `frontend/src/app/infrastructure/library/library-checklist-templates-page.component.ts`
- **Route**: `/library/checklist-templates`

## Purpose

Página de gestión de la biblioteca de plantillas de criterios. Lista todas las ChecklistTemplates con panel de filtros lateral (solo tags), modo dual lista/cuadrícula y acciones Editar/Eliminar.

## Domain type

```typescript
interface ChecklistTemplate {
  id: string
  name: string
  description: string | null
  tags: string[]
  items: string[]
  createdAt: string
  updatedAt: string
}
```

## State

- `allTemplates = signal<ChecklistTemplate[]>([])` — lista completa cargada de la API
- `allTags = signal<string[]>([])` — tags distintos de todas las plantillas
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre en tiempo real
- `selectedTags = signal<Set<string>>(new Set())` — tags seleccionados (multi-select)
- `viewMode = signal<'list' | 'grid'>('list')` — modo de visualización
- `filteredTemplates = computed<ChecklistTemplate[]>(...)` — AND de búsqueda + tags
- `hasActiveFilters = computed<boolean>(...)` — true si `searchQuery` no está vacío o `selectedTags` tiene elementos
- `checklistTemplateService = inject(ChecklistTemplateService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Template

```
p-toast
p-confirmdialog

div.page-layout

  // LEFT PANEL — sticky filter sidebar
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.checklist_template.filter.clear' | translate

    // Tags filter — toggle-button chips (solo visible si existen tags)
    @if allTags().length > 0
      div.filter-section
        span.filter-section-title → 'library.checklist_template.filter.tags' | translate
        div.tag-chips
          @for tag of allTags(); track tag
            button.tag-chip type="button"
              [class.tag-chip--active]="selectedTags().has(tag)"
              (click): toggleTag(tag)
              → tag

  // MAIN AREA
  div.main-area

    // Page header (title + actions)
    div.page-header
      div.header-text
        h1.page-title → 'library.checklist_template.title' | translate
        p.page-subtitle → 'library.checklist_template.subtitle' | translate
      div.header-actions
        @if viewMode() === 'list'
          p-button [text] severity="secondary" icon="pi pi-th-large"
            [ariaLabel]: 'library.checklist_template.view_grid' | translate
            (onClick): viewMode.set('grid')
        @else
          p-button [text] severity="secondary" icon="pi pi-list"
            [ariaLabel]: 'library.checklist_template.view_list' | translate
            (onClick): viewMode.set('list')
        p-button icon="pi pi-plus"
          [label]: 'library.checklist_template.new' | translate
          (onClick): router.navigate(['/library/checklist-templates/new'])

    // Full-width search
    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.checklist_template.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      // 5 skeleton rows
      p-skeleton height="60px" styleClass="w-full"  // × 5

    @else if filteredTemplates().length === 0
      p-message severity="info"
        [text]: allTemplates().length === 0
          ? ('library.checklist_template.empty' | translate)
          : ('library.checklist_template.empty_filtered' | translate)

    @else if viewMode() === 'list'
      // LIST MODE — filas
      div.template-list
        @for template of filteredTemplates(); track template.id
          div.template-row
            div.template-row__main
              span.template-row__name → template.name
              @if template.description
                span.template-row__desc → template.description
            div.template-row__meta
              span.template-row__count
                → 'library.checklist_template.item_count' | translate: { count: template.items.length }
              @for tag of template.tags; track tag
                p-tag [value]="tag" severity="secondary"
            div.template-row__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): router.navigate(['/library/checklist-templates', template.id, 'edit'])
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(template)

    @else
      // GRID MODE — tarjetas
      div.template-grid
        @for template of filteredTemplates(); track template.id
          div.template-card (click): router.navigate(['/library/checklist-templates', template.id, 'edit'])
            div.template-card__header
              span.template-card__name → template.name
              span.template-card__count
                → 'library.checklist_template.item_count' | translate: { count: template.items.length }
            @if template.description
              p.template-card__desc → template.description
            @if template.tags.length > 0
              div.template-card__tags
                @for tag of template.tags; track tag
                  span.template-tag → tag
            div.template-card__actions (click)="$event.stopPropagation()"
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): router.navigate(['/library/checklist-templates', template.id, 'edit'])
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(template)
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: carga en paralelo `ChecklistTemplateService.getAll()` → `allTemplates.set(...)` y `ChecklistTemplateService.getTags()` → `allTags.set(...)`. `loading.set(true)` antes, `loading.set(false)` en finally. En error: `p-toast severity="error"` con `i18n: 'library.checklist_template.load_error'`.
- **filteredTemplates** (computed): AND de:
  - `searchQuery`: filtra por `template.name` (case-insensitive, `includes`)
  - `selectedTags`: si `selectedTags().size > 0`, solo plantillas que contengan **todos** los tags seleccionados (`selectedTags().has(tag)` para cada tag en `template.tags`)
- **hasActiveFilters** (computed): `searchQuery().length > 0 || selectedTags().size > 0`.
- **toggleTag(tag)**: crea nuevo `Set` a partir del actual, añade si no está o elimina si está; actualiza `selectedTags`.
- **clearFilters()**: `searchQuery.set('')` y `selectedTags.set(new Set())`.
- **confirmDelete(template)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.checklist_template.delete_confirm'` (interpolando `template.name`). En confirmar: `ChecklistTemplateService.delete(template.id)` → recarga `loadData()`. En error: `p-toast severity="error"` con `i18n: 'library.checklist_template.delete_error'`.
- **Grid card click**: navega a `/library/checklist-templates/:id/edit`. El `div.template-card__actions` para propagación con `$event.stopPropagation()`.

## Layout

```
┌────────────────────────────────────────────────────────────────────────┐
│  ┌──────────────┐  ┌─────────────────────────────────────────────────┐ │
│  │ Limpiar      │  │  Plantillas de criterios       [⊞] [+ Nueva]    │ │
│  │              │  │  ┌────────────────────────────────────────────┐  │ │
│  │ TAGS         │  │  │ Buscar plantilla...                        │  │ │
│  │ [tecnica]    │  │  └────────────────────────────────────────────┘  │ │
│  │ [relajacion] │  │  ┌────────────────────────────┬──────┬─────────┐ │ │
│  │ [postura]    │  │  │ Técnica de pulgar          │ 3    │ ✎  🗑   │ │ │
│  │              │  │  ├────────────────────────────┼──────┼─────────┤ │ │
│  │              │  │  │ Postura correcta           │ 5    │ ✎  🗑   │ │ │
│  │              │  │  └────────────────────────────┴──────┴─────────┘ │ │
│  └──────────────┘  └─────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 240px; flex-shrink: 0; padding: 24px 20px; border-right: 1px solid var(--surface-border); position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto;`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 20px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`
- `.search-bar > .search-input`: `width: 100%`

## Responsive

| Elemento              | Móvil (< 768px)                               | Escritorio (≥ 768px)   |
| --------------------- | --------------------------------------------- | ---------------------- |
| `.page-layout`        | `flex-direction: column`                      | `flex-direction: row`  |
| `.filter-panel`       | `width: 100%; position: static; height: auto` | `width: 240px; sticky` |
| `.template-row__meta` | `display: none`                               | visible                |
| `.main-area`          | `padding: 16px`                               | `padding: 24px`        |
| `.page-header`        | `flex-direction: column; gap: 12px`           | `flex-direction: row`  |
| `.template-grid`      | `grid-template-columns: 1fr`                  | `auto-fill min 200px`  |

## Loading state

`@if loading()` muestra 5 `p-skeleton height="60px" styleClass="w-full"`. Error en carga → `p-toast severity="error"` con `'library.checklist_template.load_error'`.

## Empty states

- **Sin plantillas en la API**: `p-message severity="info"` con `'library.checklist_template.empty'`.
- **Sin resultados tras filtrar**: `p-message severity="info"` con `'library.checklist_template.empty_filtered'`.

## CSS classes

```css
.page-layout {
  display: flex;
  min-height: calc(100vh - var(--topnav-height, 56px));
}

.filter-panel {
  width: 240px;
  flex-shrink: 0;
  padding: 24px 20px;
  border-right: 1px solid var(--surface-border);
  position: sticky;
  top: var(--topnav-height, 56px);
  align-self: flex-start;
  height: calc(100vh - var(--topnav-height, 56px));
  overflow-y: auto;
}

.filter-section {
  margin-bottom: 20px;
}

.filter-section-title {
  display: block;
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-color-secondary);
  margin-bottom: 8px;
}

.clear-btn {
  display: block;
  width: 100%;
  text-align: left;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  margin-bottom: 16px;
  background: none;
  border: none;
  padding: 0;
  font-family: inherit;
}

.clear-btn.active {
  color: var(--primary-color);
  font-weight: 600;
}

.tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-chip {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 12px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.tag-chip:hover:not(.tag-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.tag-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}

.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.header-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
}

.page-subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-bar {
  display: flex;
}

.search-input {
  width: 100%;
}

/* ── LIST MODE ── */

.template-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.template-row {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}

.template-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.template-row__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-row__desc {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-row__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.template-row__count {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  white-space: nowrap;
}

.template-row__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

/* ── GRID MODE ── */

.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.template-card {
  display: flex;
  flex-direction: column;
  padding: 16px 16px 8px;
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  cursor: pointer;
  transition: border-color 0.15s;
  min-height: 120px;
}

.template-card:hover {
  border-color: var(--primary-color);
}

.template-card__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.template-card__name {
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--primary-color);
  line-height: 1.2;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-card__count {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  flex-shrink: 0;
  white-space: nowrap;
}

.template-card__desc {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  line-height: 1.4;
  margin: 0 0 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.template-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 6px;
}

.template-tag {
  font-size: 11px;
  border-radius: 10px;
  padding: 1px 8px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  color: var(--text-color-secondary);
}

.template-card__actions {
  display: flex;
  gap: 2px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--surface-border);
  opacity: 0;
  transition: opacity 0.15s;
}

.template-card:hover .template-card__actions {
  opacity: 1;
}

@media (max-width: 767px) {
  .page-layout {
    flex-direction: column;
  }

  .filter-panel {
    width: 100%;
    position: static;
    height: auto;
    border-right: none;
    border-bottom: 1px solid var(--surface-border);
  }

  .main-area {
    padding: 16px;
  }

  .page-header {
    flex-direction: column;
    gap: 12px;
  }

  .template-row__meta {
    display: none;
  }

  .template-grid {
    grid-template-columns: 1fr;
  }
}
```

## i18n keys

| Key                                             | Spanish                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| `library.checklist_template.title`              | Plantillas de criterios                                              |
| `library.checklist_template.subtitle`           | Listas reutilizables de criterios para tus ejercicios                |
| `library.checklist_template.new`                | Nueva plantilla                                                      |
| `library.checklist_template.empty`              | No hay plantillas. Crea la primera.                                  |
| `library.checklist_template.empty_filtered`     | No hay plantillas que coincidan con los filtros.                     |
| `library.checklist_template.search_placeholder` | Buscar plantilla...                                                  |
| `library.checklist_template.load_error`         | Error al cargar las plantillas                                       |
| `library.checklist_template.delete_error`       | Error al eliminar la plantilla                                       |
| `library.checklist_template.delete_confirm`     | ¿Eliminar la plantilla «{{name}}»? Esta acción no se puede deshacer. |
| `library.checklist_template.view_grid`          | Ver en cuadrícula                                                    |
| `library.checklist_template.view_list`          | Ver en lista                                                         |
| `library.checklist_template.filter.clear`       | Limpiar filtros                                                      |
| `library.checklist_template.filter.tags`        | Tags                                                                 |
| `library.checklist_template.item_count`         | {{count}} criterios                                                  |
| `action.edit`                                   | Editar                                                               |
| `action.delete`                                 | Eliminar                                                             |
