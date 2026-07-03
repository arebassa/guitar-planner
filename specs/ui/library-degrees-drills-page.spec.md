# LibraryDegreesDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-degrees-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-degrees-drills-page.component.ts`
- **Route**: `/library/degrees-drills`

## Purpose

Lista y gestión de la biblioteca de DegreesDrills — configuraciones para practicar la resolución de grados diatónicos en una escala dada.

## State

```ts
allDrills = signal<DegreesDrill[]>([])
availableScales = signal<Scale[]>([])
loading = signal(false)
searchQuery = signal('')
selectedAdvanceModes = signal<Set<'bpm' | 'manual'>>(new Set())

filteredDrills = computed<DegreesDrill[]>(() => {
  let result = allDrills()
  const q = searchQuery().trim().toLowerCase()
  if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
  if (selectedAdvanceModes().size > 0)
    result = result.filter((d) => selectedAdvanceModes().has(d.advanceMode))
  return result
})

hasActiveFilters = computed<boolean>(
  () => searchQuery().trim().length > 0 || selectedAdvanceModes().size > 0,
)

// Lookup rápido de nombre de escala
scaleNameById = computed<Map<string, string>>(
  () => new Map(availableScales().map((s) => [s.id, s.name])),
)

degreesDrillService = inject(DegreesDrillService)
scaleService = inject(ScaleService)
router = inject(Router)
confirmationService = inject(ConfirmationService)
messageService = inject(MessageService)
t = inject(TranslateService)
```

## Template

```
p-toast
p-confirmdialog

div.page-layout

  // PANEL LATERAL — filtros
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click)="clearFilters()"
        → 'library.degrees_drill.filter.clear' | translate

    div.filter-section
      span.filter-section-title
        → 'library.degrees_drill.filter.advance_mode' | translate
      div.quality-chips
        @for mode of ['bpm', 'manual']; track mode
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
            (click)="toggleAdvanceMode(mode)"
            → ('library.degrees_drill.advance.' + mode) | translate

  // ÁREA PRINCIPAL
  div.main-area

    div.page-header
      div.header-text
        h1.page-title → 'library.degrees_drill.title' | translate
        p.page-subtitle → 'library.degrees_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.degrees_drill.new' | translate
          (onClick): router.navigate(['/library/degrees-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]: 'library.degrees_drill.search_placeholder' | translate
        [ngModel]: searchQuery()
        (ngModelChange): searchQuery.set($event)

    @if loading()
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="68px" styleClass="w-full mb-2"

    @else if filteredDrills().length === 0
      p-message severity="info"
        [text]: hasActiveFilters()
          ? ('library.degrees_drill.empty_filtered' | translate)
          : ('library.degrees_drill.empty' | translate)

    @else
      div.drill-list
        @for drill of filteredDrills(); track drill.id
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag
                  [value]: scaleNameById().get(drill.scaleId) ?? drill.scaleId
                  severity="secondary"
                p-tag
                  [value]: ('library.degrees_drill.advance.' + drill.advanceMode) | translate
                  severity="info"
                p-tag
                  [value]: drill.sequenceLength + ' ' + ('library.degrees_drill.sequence_length_label' | translate)
                  severity="secondary"
                p-tag
                  [value]: drill.selectedDegrees.length + ' ' + ('library.degrees_drill.degrees_count_label' | translate)
                  severity="secondary"
            div.drill-row__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editDrill(drill)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(drill)
```

## Interactions

- **ngOnInit()**: `loadData()`.

- **loadData()**:
  - `loading.set(true)`.
  - `Promise.all([DegreesDrillService.getAll(), ScaleService.getAll()])` → `allDrills.set(drills)`, `availableScales.set(scales)`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.degrees_drill.load_error') })`.
  - `loading.set(false)` (en finally).

- **toggleAdvanceMode(mode)**:
  - Crea nuevo `Set` desde `selectedAdvanceModes()`.
  - Si contiene `mode` → lo elimina; si no → lo añade.
  - `selectedAdvanceModes.set(newSet)`.

- **clearFilters()**: `searchQuery.set('')`. `selectedAdvanceModes.set(new Set())`.

- **editDrill(drill)**: `router.navigate(['/library/degrees-drills', drill.id, 'edit'])`.

- **confirmDelete(drill)**:
  - `ConfirmationService.confirm` con `message: t.instant('library.degrees_drill.delete_confirm', { name: drill.name })`, `header: t.instant('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`.
  - En confirmar: `DegreesDrillService.delete(drill.id)` → `loadData()`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.degrees_drill.delete_error') })`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 220px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto;`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`

## Responsive

| Elemento           | Móvil (< 768px)                               | Escritorio (≥ 768px)   |
| ------------------ | --------------------------------------------- | ---------------------- |
| `.page-layout`     | `flex-direction: column`                      | `flex-direction: row`  |
| `.filter-panel`    | `width: 100%; position: static; height: auto` | `width: 220px; sticky` |
| `.drill-row__tags` | `display: none`                               | visible                |
| `.main-area`       | `padding: 16px`                               | `padding: 24px`        |
| `.page-header`     | `flex-direction: column; gap: 12px`           | `flex-direction: row`  |

## Loading state

5 `p-skeleton height="68px" styleClass="w-full mb-2"`. Error: `p-toast severity="error"`.

## Empty states

- **Sin drills (sin filtros activos)**: `p-message severity="info"` con `'library.degrees_drill.empty'`.
- **Sin resultados con filtros activos**: `p-message severity="info"` con `'library.degrees_drill.empty_filtered'`.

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

| Key                                           | Spanish                                                        |
| --------------------------------------------- | -------------------------------------------------------------- |
| `library.degrees_drill.title`                 | Degrees Drills                                                 |
| `library.degrees_drill.subtitle`              | Configuraciones para practicar grados diatónicos en una escala |
| `library.degrees_drill.new`                   | Nuevo degrees drill                                            |
| `library.degrees_drill.search_placeholder`    | Buscar degrees drill...                                        |
| `library.degrees_drill.empty`                 | No hay degrees drills. Crea el primero.                        |
| `library.degrees_drill.empty_filtered`        | No hay degrees drills que coincidan con los filtros.           |
| `library.degrees_drill.load_error`            | Error al cargar los degrees drills                             |
| `library.degrees_drill.delete_confirm`        | ¿Eliminar el drill «{{name}}»?                                 |
| `library.degrees_drill.delete_error`          | Error al eliminar el degrees drill                             |
| `library.degrees_drill.filter.clear`          | Limpiar filtros                                                |
| `library.degrees_drill.filter.advance_mode`   | Modo de avance                                                 |
| `library.degrees_drill.advance.bpm`           | BPM                                                            |
| `library.degrees_drill.advance.manual`        | Manual                                                         |
| `library.degrees_drill.sequence_length_label` | acordes                                                        |
| `library.degrees_drill.degrees_count_label`   | grados                                                         |
| `action.edit`                                 | Editar                                                         |
| `action.delete`                               | Eliminar                                                       |
| `action.confirm`                              | Confirmar                                                      |

## Validation

Sin formulario en esta página.
