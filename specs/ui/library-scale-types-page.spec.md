# LibraryScaleTypesPage

## Metadata

- **Type**: page
- **Selector**: `app-library-scale-types-page`
- **File**: `frontend/src/app/infrastructure/library/library-scale-types-page.component.ts`
- **Route**: `/library/scale-types`

## Purpose

Lista y gestión de tipos de escala. Permite crear, editar y eliminar tipos de escala definidos por su nombre y array de intervalos (offsets de semitonos 0–11). Los tipos pre-sembrados y los creados por el usuario son todos editables; la eliminación está bloqueada si el tipo es referenciado por una o más Escalas.

## State

- `allScaleTypes = signal<ScaleType[]>([])` — lista completa cargada de la API
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (tiempo real)
- `selectedNoteCounts = signal<Set<number>>(new Set())` — filtro por número de notas
- `filteredScaleTypes = computed<ScaleType[]>(...)` — AND de todos los filtros activos
- `hasActiveFilters = computed<boolean>(...)` — true si `searchQuery` no está vacío o `selectedNoteCounts` tiene elementos
- `availableNoteCounts = computed<number[]>(...)` — nota-counts únicos de todos los tipos, ordenados
- `scaleTypeService = inject(ScaleTypeService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
// Mapeo de offset semitonal → nombre de nota (desde C, en sostenidos)
const SEMITONE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

function intervalToNoteName(semitone: number): string {
  return SEMITONE_NAMES[semitone] ?? String(semitone)
}
```

## Template

```
p-toast
p-confirmdialog

div.page-layout

  // LEFT PANEL — sidebar de filtros sticky
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.scale_type.filter.clear' | translate

    // Filtro por número de notas — chips
    @if availableNoteCounts().length > 1
      div.filter-section
        span.filter-section-title → 'library.scale_type.filter.note_count' | translate
        div.quality-chips
          @for n of availableNoteCounts(); track n
            button.quality-chip type="button"
              [class.quality-chip--active]="selectedNoteCounts().has(n)"
              (click): toggleNoteCount(n)
              → n + ' ' + ('library.scale_type.notes_label' | translate)

  // ÁREA PRINCIPAL
  div.main-area

    // Cabecera de página
    div.page-header
      div.header-text
        h1.page-title → 'library.scale_type.title' | translate
        p.page-subtitle → 'library.scale_type.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.scale_type.new' | translate
          (onClick): router.navigate(['/library/scale-types/new'])

    // Barra de búsqueda
    div.search-bar
      span.p-input-icon-left
        i.pi.pi-search
        input pInputText class="search-input"
          [placeholder]="'library.scale_type.search_placeholder' | translate"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"

    // Lista
    @if loading()
      // 5 skeletons
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="58px" styleClass="w-full mb-2"

    @else if filteredScaleTypes().length === 0
      div.empty-state
        i.pi.pi-list-check.empty-state__icon
        p.empty-state__title
          → allScaleTypes().length === 0
            ? ('library.scale_type.empty' | translate)
            : ('library.scale_type.empty_filtered' | translate)
        @if allScaleTypes().length === 0
          p-button icon="pi pi-plus"
            [label]: 'library.scale_type.new' | translate
            (onClick): router.navigate(['/library/scale-types/new'])

    @else
      div.scale-type-list
        @for st of filteredScaleTypes(); track st.id
          div.scale-type-row
            div.scale-type-row__info
              span.scale-type-row__name → st.name
              div.scale-type-row__intervals
                @for interval of st.intervals; track interval
                  span.interval-chip → intervalToNoteName(interval)
            div.scale-type-row__meta
              span.note-count-badge → st.intervals.length + ' ' + ('library.scale_type.notes_label' | translate)
            div.scale-type-row__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editScaleType(st)
              // Delete — deshabilitado con tooltip si está en uso
              span [pTooltip]="st.scaleCount > 0 ? ('library.scale_type.delete_disabled_tooltip' | translate) : null"
                    tooltipPosition="left"
                p-button [text] severity="danger" icon="pi pi-trash"
                  [disabled]="st.scaleCount > 0"
                  [ariaLabel]: 'action.delete' | translate
                  (onClick): confirmDelete(st)
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: `ScaleTypeService.getAll()` → `allScaleTypes.set(result)`. En error: `p-toast severity="error"` con `i18n: 'library.scale_type.load_error'`. `loading` true durante la llamada.
- **filteredScaleTypes** (computed):
  1. Filtra por `searchQuery` en `st.name` (case-insensitive, trim).
  2. Si `selectedNoteCounts` no está vacío, filtra por `st.intervals.length` en el Set.
  3. AND de ambas condiciones.
- **hasActiveFilters** (computed): true si `searchQuery().trim().length > 0` o `selectedNoteCounts().size > 0`.
- **availableNoteCounts** (computed): `[...new Set(allScaleTypes().map(st => st.intervals.length))].sort((a, b) => a - b)`.
- **toggleNoteCount(n)**: crea nuevo `Set` a partir del actual, añade o elimina `n`, actualiza el signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedNoteCounts.set(new Set())`.
- **editScaleType(st)**: `router.navigate(['/library/scale-types', st.id, 'edit'])`.
- **confirmDelete(st)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.scale_type.delete_confirm'` (interpolando `st.name`). En confirmar: `ScaleTypeService.delete(st.id)` → recarga lista. En error: `p-toast severity="error"` con `i18n: 'library.scale_type.delete_error'`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 220px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto; border-right: 1px solid var(--surface-border);`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`
- `.search-bar`: `width: 100%;` — el `input.search-input` ocupa todo el ancho.

## Responsive

| Elemento                     | Móvil (< 768px)                                                                                                   | Escritorio (≥ 768px)   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `.page-layout`               | `flex-direction: column`                                                                                          | `flex-direction: row`  |
| `.filter-panel`              | `width: 100%; position: static; height: auto; border-right: none; border-bottom: 1px solid var(--surface-border)` | `width: 220px; sticky` |
| `.scale-type-row__meta`      | `display: none`                                                                                                   | visible                |
| `.scale-type-row__intervals` | `display: none`                                                                                                   | visible                |
| `.main-area`                 | `padding: 16px`                                                                                                   | `padding: 24px`        |
| `.page-header`               | `flex-direction: column; gap: 12px`                                                                               | `flex-direction: row`  |

## Loading state

`@if loading()` muestra 5 `p-skeleton height="58px"`. Error en carga → `p-toast severity="error"`.

## Empty states

- **Sin tipos en la API**: icono `pi-list-check` (64px, `--text-color-secondary`) + texto `'library.scale_type.empty'` + botón primary `'library.scale_type.new'`.
- **Sin resultados tras filtrar**: icono `pi-list-check` + texto `'library.scale_type.empty_filtered'` (sin botón CTA).

## CSS classes

```css
/* Reutilizadas del sistema de diseño (mismas definiciones que library-chords-page) */
.page-layout {
  display: flex;
  min-height: calc(100vh - var(--topnav-height, 56px));
}
.filter-panel {
  width: 220px;
  flex-shrink: 0;
  padding: 24px 16px;
  position: sticky;
  top: var(--topnav-height, 56px);
  align-self: flex-start;
  height: calc(100vh - var(--topnav-height, 56px));
  overflow-y: auto;
  border-right: 1px solid var(--surface-border);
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
/* Chips de filtro (reutiliza .quality-chip de chords) */
.quality-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.quality-chip {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.quality-chip:hover:not(.quality-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.quality-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
/* Área principal */
.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  width: 100%;
}
.search-input {
  width: 100%;
}
/* Lista de tipos de escala */
.scale-type-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scale-type-row {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  transition: border-color 0.15s;
}
.scale-type-row:hover {
  border-color: var(--surface-hover);
}
.scale-type-row__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.scale-type-row__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.scale-type-row__intervals {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.interval-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 22px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--text-color-secondary);
  font-family: 'Courier New', monospace;
}
/* Root interval (offset 0) — resaltado como tónica */
.interval-chip:first-child {
  border-color: var(--primary-color);
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
}
.scale-type-row__meta {
  flex-shrink: 0;
}
.note-count-badge {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  white-space: nowrap;
}
.scale-type-row__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
/* Empty state */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 24px;
  text-align: center;
}
.empty-state__icon {
  font-size: 48px;
  color: var(--text-color-secondary);
}
.empty-state__title {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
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
    padding: 16px;
  }
  .main-area {
    padding: 16px;
  }
  .page-header {
    flex-direction: column;
    gap: 12px;
  }
  .scale-type-row__meta {
    display: none;
  }
  .scale-type-row__intervals {
    display: none;
  }
}
```

## i18n keys

| Key                                          | Spanish                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| `library.scale_type.title`                   | Tipos de escala                                                           |
| `library.scale_type.subtitle`                | Gestiona los tipos de escala y sus fórmulas de intervalos                 |
| `library.scale_type.new`                     | Nuevo tipo de escala                                                      |
| `library.scale_type.search_placeholder`      | Buscar tipo de escala...                                                  |
| `library.scale_type.empty`                   | No hay tipos de escala. Crea el primero.                                  |
| `library.scale_type.empty_filtered`          | No hay tipos de escala que coincidan con los filtros.                     |
| `library.scale_type.load_error`              | Error al cargar los tipos de escala                                       |
| `library.scale_type.delete_confirm`          | ¿Eliminar el tipo de escala «{{name}}»? Esta acción no se puede deshacer. |
| `library.scale_type.delete_error`            | Error al eliminar el tipo de escala                                       |
| `library.scale_type.delete_disabled_tooltip` | No se puede eliminar: está en uso por una o más escalas                   |
| `library.scale_type.filter.clear`            | Limpiar filtros                                                           |
| `library.scale_type.filter.note_count`       | Número de notas                                                           |
| `library.scale_type.notes_label`             | notas                                                                     |

## Validation

Esta es una página de lista — no hay formulario inline. La eliminación está controlada por estado del botón, no por formulario.

| Key | Campo | Condición                                       |
| --- | ----- | ----------------------------------------------- |
| —   | —     | (sin validaciones de formulario en esta página) |

## API contract

`ScaleType` devuelto por la API incluye el campo `scaleCount: number` (número de Escalas que referencian este tipo). Si `scaleCount > 0`, el botón de eliminar está deshabilitado con tooltip. El backend rechaza DELETE con 409 si `scaleCount > 0` (defensa en profundidad).
