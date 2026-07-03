# LibrarySweepDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-sweep-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-sweep-drills-page.component.ts`
- **Route**: `/library/sweep-drills`

## Purpose

Lista y gestión de la biblioteca de SweepDrills — configuraciones para practicar la localización de una nota en todas las cuerdas del mástil.

## State

```ts
allDrills = signal<SweepDrill[]>([])
loading = signal(false)
searchQuery = signal('')
selectedTimerModes = signal<Set<'countdown' | 'free'>>(new Set())

filteredDrills = computed<SweepDrill[]>(() => {
  let result = allDrills()
  const q = searchQuery().trim().toLowerCase()
  if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
  if (selectedTimerModes().size > 0)
    result = result.filter((d) => selectedTimerModes().has(d.timer.mode))
  return result
})

hasActiveFilters = computed<boolean>(
  () => searchQuery().trim().length > 0 || selectedTimerModes().size > 0,
)

sweepDrillService = inject(SweepDrillService)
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
        → 'library.sweep_drill.filter.clear' | translate

    div.filter-section
      span.filter-section-title
        → 'library.sweep_drill.filter.timer_mode' | translate
      div.quality-chips
        @for mode of ['countdown', 'free']; track mode
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click)="toggleTimerMode(mode)"
            → ('library.sweep_drill.timer.' + mode) | translate

  // ÁREA PRINCIPAL
  div.main-area

    div.page-header
      div.header-text
        h1.page-title → 'library.sweep_drill.title' | translate
        p.page-subtitle → 'library.sweep_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.sweep_drill.new' | translate
          (onClick): router.navigate(['/library/sweep-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]: 'library.sweep_drill.search_placeholder' | translate
        [ngModel]: searchQuery()
        (ngModelChange): searchQuery.set($event)

    @if loading()
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="68px" styleClass="w-full mb-2"

    @else if filteredDrills().length === 0
      p-message severity="info"
        [text]: hasActiveFilters()
          ? ('library.sweep_drill.empty_filtered' | translate)
          : ('library.sweep_drill.empty' | translate)

    @else
      div.drill-list
        @for drill of filteredDrills(); track drill.id
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag
                  [value]: fretRangeLabel(drill)
                  severity="secondary"
                p-tag
                  [value]: ('library.sweep_drill.timer.' + drill.timer.mode) | translate
                  severity="info"
                p-tag
                  [value]: stringsLabel(drill)
                  severity="secondary"
                p-tag
                  [value]: noteCountLabel(drill)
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
  - `SweepDrillService.getAll()` → `allDrills.set(result)`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.sweep_drill.load_error') })`.
  - `loading.set(false)` (en finally).

- **toggleTimerMode(mode)**:
  - Crea nuevo `Set` desde `selectedTimerModes()`.
  - Si contiene `mode` → lo elimina; si no → lo añade.
  - `selectedTimerModes.set(newSet)`.

- **clearFilters()**: `searchQuery.set('')`. `selectedTimerModes.set(new Set())`.

- **fretRangeLabel(drill)**: `drill.fretFrom + '–' + drill.fretTo`.

- **stringsLabel(drill)**: `drill.strings.length + ' ' + t.instant('library.sweep_drill.strings_label')`.

- **noteCountLabel(drill)**: si `drill.noteCount === null` → `t.instant('library.sweep_drill.open_session')`; si no → `drill.noteCount + ' ' + t.instant('library.sweep_drill.notes_label')`.

- **editDrill(drill)**: `router.navigate(['/library/sweep-drills', drill.id, 'edit'])`.

- **confirmDelete(drill)**:
  - `ConfirmationService.confirm` con `message: t.instant('library.sweep_drill.delete_confirm', { name: drill.name })`, `header: t.instant('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`.
  - En confirmar: `SweepDrillService.delete(drill.id)` → `loadData()`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.sweep_drill.delete_error') })`.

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

- **Sin drills (sin filtros activos)**: `p-message severity="info"` con `'library.sweep_drill.empty'`.
- **Sin resultados con filtros activos**: `p-message severity="info"` con `'library.sweep_drill.empty_filtered'`.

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

| Key                                      | Spanish                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| `library.sweep_drill.title`              | Sweep Drills                                                                 |
| `library.sweep_drill.subtitle`           | Configuraciones para practicar la localización de notas en todas las cuerdas |
| `library.sweep_drill.new`                | Nuevo sweep drill                                                            |
| `library.sweep_drill.search_placeholder` | Buscar sweep drill...                                                        |
| `library.sweep_drill.empty`              | No hay sweep drills. Crea el primero.                                        |
| `library.sweep_drill.empty_filtered`     | No hay sweep drills que coincidan con los filtros.                           |
| `library.sweep_drill.load_error`         | Error al cargar los sweep drills                                             |
| `library.sweep_drill.delete_confirm`     | ¿Eliminar el drill «{{name}}»?                                               |
| `library.sweep_drill.delete_error`       | Error al eliminar el sweep drill                                             |
| `library.sweep_drill.filter.clear`       | Limpiar filtros                                                              |
| `library.sweep_drill.filter.timer_mode`  | Temporizador                                                                 |
| `library.sweep_drill.timer.countdown`    | Cuenta atrás                                                                 |
| `library.sweep_drill.timer.free`         | Libre                                                                        |
| `library.sweep_drill.strings_label`      | cuerdas                                                                      |
| `library.sweep_drill.notes_label`        | notas                                                                        |
| `library.sweep_drill.open_session`       | Sesión abierta                                                               |
| `action.edit`                            | Editar                                                                       |
| `action.delete`                          | Eliminar                                                                     |
| `action.confirm`                         | Confirmar                                                                    |

## Validation

Sin formulario en esta página.
