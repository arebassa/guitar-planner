# LibraryScalesPage

## Metadata

- **Type**: page
- **Selector**: `app-library-scales-page`
- **File**: `frontend/src/app/infrastructure/library/library-scales-page.component.ts`
- **Route**: `/library/scales`

## Purpose

Lista y gestión de la biblioteca de escalas. Cada Escala combina una raíz (nota cromática) con un ScaleType para derivar su nombre automáticamente (e.g. "C# Dórico"). Permite crear, editar y eliminar escalas. La eliminación está bloqueada si la escala está referenciada por algún ejercicio.

## State

- `allScales = signal<Scale[]>([])` — lista completa cargada de la API
- `allScaleTypes = signal<ScaleType[]>([])` — tipos disponibles para el filtro lateral
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre derivado (tiempo real)
- `selectedRoots = signal<Set<string>>(new Set())` — raíces seleccionadas (multi-select)
- `selectedScaleTypeIds = signal<Set<string>>(new Set())` — IDs de ScaleTypes seleccionados
- `filteredScales = computed<Scale[]>(...)` — AND de todos los filtros activos
- `hasActiveFilters = computed<boolean>(...)` — true si hay algún filtro o búsqueda activos
- `scaleService = inject(ScaleService)`
- `scaleTypeService = inject(ScaleTypeService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
```

El nombre de la escala se deriva en frontend como `scale.root + ' ' + scale.scaleTypeName`.

## Template

```
p-toast
p-confirmdialog

div.page-layout

  // PANEL LATERAL — filtros
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.scale.filter.clear' | translate

    // Filtro por raíz — botones de toggle
    div.filter-section
      span.filter-section-title → 'library.scale.filter.root' | translate
      div.root-grid
        @for root of roots; track root
          button.root-btn type="button"
            [class.root-btn--active]="selectedRoots().has(root)"
            (click): toggleRoot(root)
            → root

    // Filtro por tipo de escala — chips
    @if allScaleTypes().length > 0
      div.filter-section
        span.filter-section-title → 'library.scale.filter.scale_type' | translate
        div.quality-chips
          @for st of allScaleTypes(); track st.id
            button.quality-chip type="button"
              [class.quality-chip--active]="selectedScaleTypeIds().has(st.id)"
              (click): toggleScaleType(st.id)
              → st.name

  // ÁREA PRINCIPAL
  div.main-area

    // Cabecera de página
    div.page-header
      div.header-text
        h1.page-title → 'library.scale.title' | translate
        p.page-subtitle → 'library.scale.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.scale.new' | translate
          (onClick): router.navigate(['/library/scales/new'])

    // Barra de búsqueda
    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.scale.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="52px" styleClass="w-full mb-2"

    @else if filteredScales().length === 0
      div.empty-state
        i.pi.pi-music.empty-state__icon
        p.empty-state__title
          → allScales().length === 0
            ? ('library.scale.empty' | translate)
            : ('library.scale.empty_filtered' | translate)
        @if allScales().length === 0
          p-button icon="pi pi-plus"
            [label]: 'library.scale.new' | translate
            (onClick): router.navigate(['/library/scales/new'])

    @else
      div.scale-list
        @for scale of filteredScales(); track scale.id
          div.scale-row
            div.scale-row__info
              span.scale-row__name → scaleName(scale)   // scale.root + ' ' + scale.scaleTypeName
              span.scale-row__meta
                p-tag [value]="scale.scaleTypeName" severity="secondary"
                span.fingering-count
                  → scale.fingeringCount + ' ' + ('library.scale.fingerings_label' | translate)
            div.scale-row__actions
              p-button [text] severity="secondary" icon="pi pi-eye"
                [ariaLabel]: 'action.view' | translate
                (onClick): viewDetail(scale)
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editScale(scale)
              span [pTooltip]="scale.exerciseCount > 0 ? ('library.scale.delete_disabled_tooltip' | translate) : null"
                    tooltipPosition="left"
                p-button [text] severity="danger" icon="pi pi-trash"
                  [disabled]="scale.exerciseCount > 0"
                  [ariaLabel]: 'action.delete' | translate
                  (onClick): confirmDelete(scale)
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: carga en paralelo `ScaleService.getAll()` → `allScales.set(result)` y `ScaleTypeService.getAll()` → `allScaleTypes.set(result)`. En error: `p-toast severity="error"` con `i18n: 'library.scale.load_error'`.
- **filteredScales** (computed): AND de:
  1. `searchQuery` sobre `scaleName(scale)` (insensible a mayúsculas).
  2. `selectedRoots` sobre `scale.root`.
  3. `selectedScaleTypeIds` sobre `scale.scaleTypeId`.
- **hasActiveFilters** (computed): true si `searchQuery().trim().length > 0` o algún Set tiene `size > 0`.
- **scaleName(scale)**: `scale.root + ' ' + scale.scaleTypeName`.
- **toggleRoot(root)**: crea nuevo Set, añade o elimina la raíz, actualiza signal.
- **toggleScaleType(id)**: crea nuevo Set, añade o elimina el ID, actualiza signal.
- **clearFilters()**: resetea `searchQuery` a `''` y todos los Sets a `new Set()`.
- **viewDetail(scale)**: `router.navigate(['/library/scales', scale.id])`.
- **editScale(scale)**: `router.navigate(['/library/scales', scale.id, 'edit'])`.
- **confirmDelete(scale)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.scale.delete_confirm'` (interpolando `scaleName(scale)`). En confirmar: `ScaleService.delete(scale.id)` → recarga lista. En error: `p-toast severity="error"` con `i18n: 'library.scale.delete_error'`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 240px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto; border-right: 1px solid var(--surface-border);`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`

## Responsive

| Elemento           | Móvil (< 768px)                                                                                                   | Escritorio (≥ 768px)   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `.page-layout`     | `flex-direction: column`                                                                                          | `flex-direction: row`  |
| `.filter-panel`    | `width: 100%; position: static; height: auto; border-right: none; border-bottom: 1px solid var(--surface-border)` | `width: 240px; sticky` |
| `.scale-row__meta` | `display: none`                                                                                                   | visible                |
| `.main-area`       | `padding: 16px`                                                                                                   | `padding: 24px`        |
| `.page-header`     | `flex-direction: column; gap: 12px`                                                                               | `flex-direction: row`  |

## Loading state

`@if loading()` muestra 5 `p-skeleton height="52px"`. Error en carga → `p-toast severity="error"`.

## Empty states

- **Sin escalas en la API**: icono `pi-music` (48px, secondary) + texto `'library.scale.empty'` + botón CTA.
- **Sin resultados tras filtrar**: icono `pi-music` + texto `'library.scale.empty_filtered'` (sin CTA).

## CSS classes

```css
.page-layout {
  display: flex;
  min-height: calc(100vh - var(--topnav-height, 56px));
}
.filter-panel {
  width: 240px;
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
.root-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.root-btn {
  min-width: 36px;
  height: 28px;
  padding: 0 6px;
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
.root-btn:hover:not(.root-btn--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.root-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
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
.scale-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scale-row {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  transition: border-color 0.15s;
}
.scale-row:hover {
  border-color: var(--surface-hover);
}
.scale-row__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.scale-row__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.scale-row__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.fingering-count {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}
.scale-row__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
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
  .scale-row__meta {
    display: none;
  }
}
```

## i18n keys

| Key                                     | Spanish                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| `library.scale.title`                   | Escalas                                                                       |
| `library.scale.subtitle`                | Gestiona tu biblioteca de escalas y sus digitaciones                          |
| `library.scale.new`                     | Nueva escala                                                                  |
| `library.scale.search_placeholder`      | Buscar escala...                                                              |
| `library.scale.empty`                   | No hay escalas. Crea la primera.                                              |
| `library.scale.empty_filtered`          | No hay escalas que coincidan con los filtros.                                 |
| `library.scale.load_error`              | Error al cargar las escalas                                                   |
| `library.scale.delete_confirm`          | ¿Eliminar la escala «{{name}}»? También se eliminarán todas sus digitaciones. |
| `library.scale.delete_error`            | Error al eliminar la escala                                                   |
| `library.scale.delete_disabled_tooltip` | No se puede eliminar: está en uso por uno o más ejercicios                    |
| `library.scale.filter.clear`            | Limpiar filtros                                                               |
| `library.scale.filter.root`             | Raíz                                                                          |
| `library.scale.filter.scale_type`       | Tipo de escala                                                                |
| `library.scale.fingerings_label`        | digitaciones                                                                  |

## Validation

Esta es una página de lista — sin formulario inline.

## API contract

`Scale` devuelto por la API incluye:

- `root: string` — nota raíz (C, C#, D, …, B)
- `scaleTypeId: string`
- `scaleTypeName: string` — nombre del ScaleType (denormalizado para evitar joins en el frontend)
- `fingeringCount: number` — número de ScaleFingerings
- `exerciseCount: number` — número de Ejercicios que referencian esta escala; si > 0, el botón eliminar está deshabilitado
