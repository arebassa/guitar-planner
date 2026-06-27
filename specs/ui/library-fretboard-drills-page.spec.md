# LibraryFretboardDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-fretboard-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-fretboard-drills-page.component.ts`
- **Route**: `/library/fretboard-drills`

## Purpose

Lista y gestión de la biblioteca de FretboardDrills. Cada drill define la configuración de un ejercicio de identificación de notas en el mástil: ventana de trastes, cuerdas, pool de notas, temporizador, modo de respuesta y comportamiento ante errores.

## State

- `allDrills = signal<FretboardDrill[]>([])` — lista completa cargada de la API
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (tiempo real)
- `selectedTimerModes = signal<Set<string>>(new Set())` — filtro por modo de temporizador
- `filteredDrills = computed<FretboardDrill[]>(...)` — AND de todos los filtros
- `hasActiveFilters = computed<boolean>(...)`
- `fretboardDrillService = inject(FretboardDrillService)`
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

  // PANEL LATERAL — filtros
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.fretboard_drill.filter.clear' | translate

    // Filtro por modo de temporizador
    div.filter-section
      span.filter-section-title → 'library.fretboard_drill.filter.timer_mode' | translate
      div.quality-chips
        @for mode of timerModes; track mode
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTimerModes().has(mode)"
            (click): toggleTimerMode(mode)
            → ('library.fretboard_drill.timer.' + mode) | translate

  // ÁREA PRINCIPAL
  div.main-area

    div.page-header
      div.header-text
        h1.page-title → 'library.fretboard_drill.title' | translate
        p.page-subtitle → 'library.fretboard_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.fretboard_drill.new' | translate
          (onClick): router.navigate(['/library/fretboard-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.fretboard_drill.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="68px" styleClass="w-full mb-2"

    @else if filteredDrills().length === 0
      div.empty-state
        i.pi.pi-desktop.empty-state__icon
        p.empty-state__title
          → allDrills().length === 0
            ? ('library.fretboard_drill.empty' | translate)
            : ('library.fretboard_drill.empty_filtered' | translate)
        @if allDrills().length === 0
          p-button icon="pi pi-plus"
            [label]: 'library.fretboard_drill.new' | translate
            (onClick): router.navigate(['/library/fretboard-drills/new'])

    @else
      div.drill-list
        @for drill of filteredDrills(); track drill.id
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag [value]="fretRangeLabel(drill)" severity="secondary"
                p-tag [value]="('library.fretboard_drill.timer.' + drill.timer.mode) | translate" severity="info"
                p-tag [value]="stringsLabel(drill)" severity="secondary"
                @if drill.noteCount !== null
                  p-tag [value]="drill.noteCount + ' ' + ('library.fretboard_drill.notes_count_label' | translate)" severity="secondary"
            div.drill-row__actions
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editDrill(drill)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(drill)
```

## Interactions

- **ngOnInit**: `loadData()`.
- **loadData()**: `FretboardDrillService.getAll()` → `allDrills.set(result)`. En error: `p-toast severity="error"` con `i18n: 'library.fretboard_drill.load_error'`.
- **filteredDrills** (computed): AND de `searchQuery` (sobre `drill.name`, insensible a mayúsculas) y `selectedTimerModes` (sobre `drill.timer.mode`).
- **hasActiveFilters** (computed): true si `searchQuery().trim().length > 0` o `selectedTimerModes().size > 0`.
- **toggleTimerMode(mode)**: crea nuevo Set, añade o elimina, actualiza signal.
- **clearFilters()**: `searchQuery.set('')` + `selectedTimerModes.set(new Set())`.
- **fretRangeLabel(drill)**: `drill.fretFrom + '–' + drill.fretTo`.
- **stringsLabel(drill)**: `drill.strings.length + ' ' + t.instant('library.fretboard_drill.strings_label')`.
- **editDrill(drill)**: `router.navigate(['/library/fretboard-drills', drill.id, 'edit'])`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.fretboard_drill.delete_confirm'` (interpolando `drill.name`). En confirmar: `FretboardDrillService.delete(drill.id)` → recarga lista. En error: `p-toast severity="error"` con `i18n: 'library.fretboard_drill.delete_error'`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 220px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto; border-right: 1px solid var(--surface-border);`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`

## Responsive

| Elemento           | Móvil (< 768px)                                                                                                   | Escritorio (≥ 768px)   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `.page-layout`     | `flex-direction: column`                                                                                          | `flex-direction: row`  |
| `.filter-panel`    | `width: 100%; position: static; height: auto; border-right: none; border-bottom: 1px solid var(--surface-border)` | `width: 220px; sticky` |
| `.drill-row__tags` | `display: none`                                                                                                   | visible                |
| `.main-area`       | `padding: 16px`                                                                                                   | `padding: 24px`        |
| `.page-header`     | `flex-direction: column; gap: 12px`                                                                               | `flex-direction: row`  |

## Loading state

5 `p-skeleton height="68px"`. Error → `p-toast severity="error"`.

## Empty states

- **Sin drills**: icono `pi-desktop` (48px, secondary) + texto `'library.fretboard_drill.empty'` + botón CTA.
- **Sin resultados**: icono `pi-desktop` + texto `'library.fretboard_drill.empty_filtered'`.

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
  .drill-row__tags {
    display: none;
  }
}
```

## i18n keys

| Key                                          | Spanish                                                   |
| -------------------------------------------- | --------------------------------------------------------- |
| `library.fretboard_drill.title`              | Ejercicios de mástil                                      |
| `library.fretboard_drill.subtitle`           | Configuraciones para identificación de notas en el mástil |
| `library.fretboard_drill.new`                | Nuevo ejercicio de mástil                                 |
| `library.fretboard_drill.search_placeholder` | Buscar ejercicio de mástil...                             |
| `library.fretboard_drill.empty`              | No hay ejercicios de mástil. Crea el primero.             |
| `library.fretboard_drill.empty_filtered`     | No hay ejercicios que coincidan con los filtros.          |
| `library.fretboard_drill.load_error`         | Error al cargar los ejercicios de mástil                  |
| `library.fretboard_drill.delete_confirm`     | ¿Eliminar el ejercicio «{{name}}»?                        |
| `library.fretboard_drill.delete_error`       | Error al eliminar el ejercicio de mástil                  |
| `library.fretboard_drill.filter.clear`       | Limpiar filtros                                           |
| `library.fretboard_drill.filter.timer_mode`  | Temporizador                                              |
| `library.fretboard_drill.timer.countdown`    | Cuenta atrás                                              |
| `library.fretboard_drill.timer.metronome`    | Metrónomo                                                 |
| `library.fretboard_drill.timer.free`         | Libre                                                     |
| `library.fretboard_drill.strings_label`      | cuerdas                                                   |
| `library.fretboard_drill.notes_count_label`  | notas                                                     |

## Validation

Sin formulario en esta página.
