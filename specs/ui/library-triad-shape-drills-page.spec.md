# LibraryTriadShapeDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-triad-shape-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-triad-shape-drills-page.component.ts`
- **Route**: `/library/triad-shape-drills`

## Purpose

Lists and manages the `TriadShapeDrill` library — filtered pools backing the `triad_shapes` ExerciseType (general fretboard triad fluency, not tied to a key). Same structural pattern as `library-fretboard-drills-page`.

## State

- `allDrills = signal<TriadShapeDrill[]>([])` — full list loaded from the API
- `loading = signal(false)`
- `searchQuery = signal('')` — filter by name (live)
- `selectedTimerModes = signal<Set<string>>(new Set())` — filter by timer mode
- `filteredDrills = computed<TriadShapeDrill[]>(...)` — AND of all active filters
- `hasActiveFilters = computed<boolean>(...)`
- `triadShapeDrillService = inject(TriadShapeDrillService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const TIMER_MODES = ['countdown', 'metronome', 'free'] as const
```

## Template

```
p-toast
p-confirmdialog

div.page-layout

  aside.filter-panel
    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.triad_shape_drill.filter.clear' | translate

    div.filter-section
      span.filter-section-title → 'library.triad_shape_drill.filter.timer_mode' | translate
      div.quality-chips
        @for (mode of timerModes; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click): toggleTimerMode(mode)
            → ('library.triad_shape_drill.timer.' + mode) | translate
        }

  div.main-area
    div.page-header
      div.header-text
        h1.page-title → 'library.triad_shape_drill.title' | translate
        p.page-subtitle → 'library.triad_shape_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.triad_shape_drill.new' | translate
          (onClick): router.navigate(['/library/triad-shape-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.triad_shape_drill.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if (loading()) {
      @for (_ of [1,2,3,4,5]; track _) {
        p-skeleton height="68px" styleClass="w-full mb-2"
      }
    } @else if (filteredDrills().length === 0) {
      p-message severity="info"
        [text]: hasActiveFilters() ? ('library.triad_shape_drill.empty_filtered' | translate) : ('library.triad_shape_drill.empty' | translate)
    } @else {
      div.drill-list
        @for (drill of filteredDrills(); track drill.id) {
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag [value]="fretRangeLabel(drill)" severity="secondary"
                p-tag [value]="('library.triad_shape_drill.timer.' + drill.timer.mode) | translate" severity="info"
                p-tag [value]="poolSizeLabel(drill)" severity="secondary"
            div.drill-row__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editDrill(drill)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(drill)
        }
    }
```

## Interactions

- **ngOnInit**: `loadData()`.
- **loadData()**: `triadShapeDrillService.getAll()` → `allDrills.set(result)`. On error: `p-toast severity="error"` with `i18n: 'library.triad_shape_drill.load_error'`.
- **filteredDrills** (computed): AND of `searchQuery` (over `drill.name`, case-insensitive) and `selectedTimerModes` (over `drill.timer.mode`).
- **hasActiveFilters** (computed): true if `searchQuery().trim().length > 0` or `selectedTimerModes().size > 0`.
- **toggleTimerMode(mode)**: new Set, add/remove, update signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedTimerModes.set(new Set())`.
- **fretRangeLabel(drill)**: `drill.fretFrom + '–' + drill.fretTo`.
- **poolSizeLabel(drill)**: `drill.roots.length + '×' + drill.qualities.length + '×' + drill.stringSets.length + '×' + drill.inversions.length` — a compact "how big is this pool" hint (e.g. `12×2×4×3`), not a translated string (the `×` is a literal multiplication sign, same convention as the ring's `pulseLabel()` fraction in `metronome-execution-widget.spec.md` — data, not a label).
- **editDrill(drill)**: `router.navigate(['/library/triad-shape-drills', drill.id, 'edit'])`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `i18n: 'library.triad_shape_drill.delete_confirm'` (interpolating `drill.name`). On confirm: `triadShapeDrillService.delete(drill.id)` → reload list. On error: `p-toast severity="error"` with `i18n: 'library.triad_shape_drill.delete_error'`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 220px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto;`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`

## Responsive

| Element            | Mobile (< 768px)                              | Desktop (≥ 768px)      |
| ------------------ | --------------------------------------------- | ---------------------- |
| `.page-layout`     | `flex-direction: column`                      | `flex-direction: row`  |
| `.filter-panel`    | `width: 100%; position: static; height: auto` | `width: 220px; sticky` |
| `.drill-row__tags` | `display: none`                               | visible                |
| `.main-area`       | `padding: 16px`                               | `padding: 24px`        |
| `.page-header`     | `flex-direction: column; gap: 12px`           | `flex-direction: row`  |

## Loading state

5 `p-skeleton height="68px"`. Error → `p-toast severity="error"`.

## Empty states

- **No drills, no active filters**: `p-message severity="info"` with `'library.triad_shape_drill.empty'`.
- **No results with active filters**: `p-message severity="info"` with `'library.triad_shape_drill.empty_filtered'`.

## CSS classes

```css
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
.drill-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drill-row {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  transition: border-color 0.15s;
}
.drill-row:hover {
  border-color: var(--surface-hover);
}
.drill-row__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.drill-row__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
}
.drill-row__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.drill-row__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
@media (max-width: 767px) {
  .page-layout {
    flex-direction: column;
  }
  .filter-panel {
    width: 100%;
    position: static;
    height: auto;
    padding: 16px;
  }
  .main-area {
    padding: 16px;
  }
  .page-header {
    flex-direction: column;
    gap: 12px;
  }
  .drill-row__tags {
    display: none;
  }
}
```

## i18n keys

| Key                                            | Spanish                                                   |
| ---------------------------------------------- | --------------------------------------------------------- |
| `library.triad_shape_drill.title`              | Ejercicios de fluidez de tríadas                          |
| `library.triad_shape_drill.subtitle`           | Configuraciones para practicar tríadas por el mástil      |
| `library.triad_shape_drill.new`                | Nuevo ejercicio de fluidez de tríadas                     |
| `library.triad_shape_drill.search_placeholder` | Buscar ejercicio...                                       |
| `library.triad_shape_drill.empty`              | No hay ejercicios de fluidez de tríadas. Crea el primero. |
| `library.triad_shape_drill.empty_filtered`     | No hay ejercicios que coincidan con los filtros.          |
| `library.triad_shape_drill.load_error`         | Error al cargar los ejercicios de fluidez de tríadas      |
| `library.triad_shape_drill.delete_confirm`     | ¿Eliminar el ejercicio «{{name}}»?                        |
| `library.triad_shape_drill.delete_error`       | Error al eliminar el ejercicio                            |
| `library.triad_shape_drill.filter.clear`       | Limpiar filtros                                           |
| `library.triad_shape_drill.filter.timer_mode`  | Temporizador                                              |
| `library.triad_shape_drill.timer.countdown`    | Cuenta atrás                                              |
| `library.triad_shape_drill.timer.metronome`    | Metrónomo                                                 |
| `library.triad_shape_drill.timer.free`         | Libre                                                     |

## Validation

No form on this page.
