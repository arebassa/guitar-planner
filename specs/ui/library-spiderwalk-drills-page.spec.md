# LibrarySpiderwalkDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-spiderwalk-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-spiderwalk-drills-page.component.ts`
- **Route**: `/library/spiderwalk-drills`

## Purpose

Lista y gestión de la biblioteca de SpiderwalkDrills — patrones de independencia de dedos definidos como una secuencia explícita de steps (dedo, traste, cuerda, técnica).

## State

```ts
type ExecutionTechnique = 'hammer_on' | 'pull_off' | 'alternate_picking' | 'free_picking'
type FretBucket = 'low' | 'mid' | 'high'       // 1–5 / 6–12 / 13–22
type StringBucket = '12' | '34' | '56'         // 1–2 / 3–4 / 5–6 cuerdas distintas

allDrills = signal<SpiderwalkDrill[]>([])
loading = signal(false)
searchQuery = signal('')
selectedTechniques = signal<Set<ExecutionTechnique>>(new Set())
selectedFretBuckets = signal<Set<FretBucket>>(new Set())
selectedStringBuckets = signal<Set<StringBucket>>(new Set())

// Rango de trastes usado por un drill: min/max fret entre todos sus steps.
// Un drill sin steps (no debería ocurrir en datos guardados, ver validación
// del form) se trata como [1, 1] para no romper el cálculo.
fretRangeOf(drill: SpiderwalkDrill): [number, number] {
  if (drill.steps.length === 0) return [1, 1]
  const frets = drill.steps.map((s) => s.fret)
  return [Math.min(...frets), Math.max(...frets)]
}

// Número de cuerdas distintas usadas por un drill.
distinctStringCountOf(drill: SpiderwalkDrill): number {
  return new Set(drill.steps.map((s) => s.string)).size
}

const FRET_BUCKET_RANGES: Record<FretBucket, [number, number]> = {
  low:  [1, 5],
  mid:  [6, 12],
  high: [13, 22],
}

const STRING_BUCKET_RANGES: Record<StringBucket, [number, number]> = {
  '12': [1, 2],
  '34': [3, 4],
  '56': [5, 6],
}

filteredDrills = computed<SpiderwalkDrill[]>(() => {
  let result = allDrills()

  const q = searchQuery().trim().toLowerCase()
  if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))

  if (selectedTechniques().size > 0)
    result = result.filter((d) => selectedTechniques().has(d.defaultTechnique))

  if (selectedFretBuckets().size > 0) {
    result = result.filter((d) => {
      const [dMin, dMax] = fretRangeOf(d)
      return [...selectedFretBuckets()].some(
        (b) => dMin <= FRET_BUCKET_RANGES[b][1] && dMax >= FRET_BUCKET_RANGES[b][0],
      )
    })
  }

  if (selectedStringBuckets().size > 0) {
    result = result.filter((d) => {
      const count = distinctStringCountOf(d)
      return [...selectedStringBuckets()].some(
        (b) => count >= STRING_BUCKET_RANGES[b][0] && count <= STRING_BUCKET_RANGES[b][1],
      )
    })
  }

  return result
})

hasActiveFilters = computed<boolean>(
  () =>
    searchQuery().trim().length > 0 ||
    selectedTechniques().size > 0 ||
    selectedFretBuckets().size > 0 ||
    selectedStringBuckets().size > 0,
)

spiderwalkDrillService = inject(SpiderwalkDrillService)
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
        → 'library.spiderwalk_drill.filter.clear' | translate

    div.filter-section
      span.filter-section-title
        → 'library.spiderwalk_drill.filter.technique' | translate
      div.quality-chips
        @for technique of ['hammer_on', 'pull_off', 'alternate_picking', 'free_picking']; track technique
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedTechniques().has(technique)"
            (click)="toggleTechnique(technique)"
            → ('library.spiderwalk_drill.technique.' + technique) | translate

    div.filter-section
      span.filter-section-title
        → 'library.spiderwalk_drill.filter.fret_range' | translate
      div.quality-chips
        @for bucket of ['low', 'mid', 'high']; track bucket
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedFretBuckets().has(bucket)"
            (click)="toggleFretBucket(bucket)"
            → ('library.spiderwalk_drill.filter.fret_bucket.' + bucket) | translate

    div.filter-section
      span.filter-section-title
        → 'library.spiderwalk_drill.filter.string_count' | translate
      div.quality-chips
        @for bucket of ['12', '34', '56']; track bucket
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedStringBuckets().has(bucket)"
            (click)="toggleStringBucket(bucket)"
            → ('library.spiderwalk_drill.filter.string_bucket.' + bucket) | translate

  // ÁREA PRINCIPAL
  div.main-area

    div.page-header
      div.header-text
        h1.page-title → 'library.spiderwalk_drill.title' | translate
        p.page-subtitle → 'library.spiderwalk_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.spiderwalk_drill.new' | translate
          (onClick): router.navigate(['/library/spiderwalk-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]: 'library.spiderwalk_drill.search_placeholder' | translate
        [ngModel]: searchQuery()
        (ngModelChange): searchQuery.set($event)

    @if loading()
      @for _ of [1,2,3,4,5]; track _
        p-skeleton height="68px" styleClass="w-full mb-2"

    @else if filteredDrills().length === 0
      p-message severity="info"
        [text]: hasActiveFilters()
          ? ('library.spiderwalk_drill.empty_filtered' | translate)
          : ('library.spiderwalk_drill.empty' | translate)

    @else
      div.drill-list
        @for drill of filteredDrills(); track drill.id
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag
                  [value]: ('library.spiderwalk_drill.technique.' + drill.defaultTechnique) | translate
                  severity="secondary"
                p-tag
                  [value]: fretRangeOf(drill)[0] + '–' + fretRangeOf(drill)[1]
                  severity="secondary"
                p-tag
                  [value]: distinctStringCountOf(drill) + ' ' + ('library.spiderwalk_drill.strings_label' | translate)
                  severity="secondary"
                p-tag
                  [value]: drill.steps.length + ' ' + ('library.spiderwalk_drill.steps_label' | translate)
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
  - `SpiderwalkDrillService.getAll()` → `allDrills.set(drills)`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.spiderwalk_drill.load_error') })`.
  - `loading.set(false)` (en finally).

- **toggleTechnique(technique: ExecutionTechnique)**:
  - Crea nuevo `Set` desde `selectedTechniques()`.
  - Si contiene `technique` → lo elimina; si no → lo añade.
  - `selectedTechniques.set(newSet)`.

- **toggleFretBucket(bucket: FretBucket)**: mismo patrón que `toggleTechnique`, sobre `selectedFretBuckets`.

- **toggleStringBucket(bucket: StringBucket)**: mismo patrón que `toggleTechnique`, sobre `selectedStringBuckets`.

- **clearFilters()**: `searchQuery.set('')`. `selectedTechniques.set(new Set())`. `selectedFretBuckets.set(new Set())`. `selectedStringBuckets.set(new Set())`.

- **editDrill(drill)**: `router.navigate(['/library/spiderwalk-drills', drill.id, 'edit'])`.

- **confirmDelete(drill)**:
  - `ConfirmationService.confirm` con `message: t.instant('library.spiderwalk_drill.delete_confirm', { name: drill.name })`, `header: t.instant('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`.
  - En confirmar: `SpiderwalkDrillService.delete(drill.id)` → `loadData()`.
  - En error: `messageService.add({ severity: 'error', detail: t.instant('library.spiderwalk_drill.delete_error') })`.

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

- **Sin drills (sin filtros activos)**: `p-message severity="info"` con `'library.spiderwalk_drill.empty'`.
- **Sin resultados con filtros activos**: `p-message severity="info"` con `'library.spiderwalk_drill.empty_filtered'`.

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

| Key                                                    | Spanish                                                 |
| ------------------------------------------------------ | ------------------------------------------------------- |
| `library.spiderwalk_drill.title`                       | Spiderwalk Drills                                       |
| `library.spiderwalk_drill.subtitle`                    | Patrones de independencia de dedos definidos como steps |
| `library.spiderwalk_drill.new`                         | Nuevo spiderwalk                                        |
| `library.spiderwalk_drill.search_placeholder`          | Buscar spiderwalk...                                    |
| `library.spiderwalk_drill.empty`                       | No hay spiderwalks. Crea el primero.                    |
| `library.spiderwalk_drill.empty_filtered`              | No hay spiderwalks que coincidan con los filtros.       |
| `library.spiderwalk_drill.load_error`                  | Error al cargar los spiderwalks                         |
| `library.spiderwalk_drill.delete_confirm`              | ¿Eliminar el drill «{{name}}»?                          |
| `library.spiderwalk_drill.delete_error`                | Error al eliminar el spiderwalk                         |
| `library.spiderwalk_drill.filter.clear`                | Limpiar filtros                                         |
| `library.spiderwalk_drill.filter.technique`            | Técnica por defecto                                     |
| `library.spiderwalk_drill.filter.fret_range`           | Rango de trastes                                        |
| `library.spiderwalk_drill.filter.fret_bucket.low`      | Trastes bajos (1–5)                                     |
| `library.spiderwalk_drill.filter.fret_bucket.mid`      | Trastes medios (6–12)                                   |
| `library.spiderwalk_drill.filter.fret_bucket.high`     | Trastes altos (13–22)                                   |
| `library.spiderwalk_drill.filter.string_count`         | Cuerdas distintas                                       |
| `library.spiderwalk_drill.filter.string_bucket.12`     | 1–2 cuerdas                                             |
| `library.spiderwalk_drill.filter.string_bucket.34`     | 3–4 cuerdas                                             |
| `library.spiderwalk_drill.filter.string_bucket.56`     | 5–6 cuerdas                                             |
| `library.spiderwalk_drill.technique.hammer_on`         | Hammer-on                                               |
| `library.spiderwalk_drill.technique.pull_off`          | Pull-off                                                |
| `library.spiderwalk_drill.technique.alternate_picking` | Alternate picking                                       |
| `library.spiderwalk_drill.technique.free_picking`      | Picado libre                                            |
| `library.spiderwalk_drill.strings_label`               | cuerdas                                                 |
| `library.spiderwalk_drill.steps_label`                 | steps                                                   |
| `action.edit`                                          | Editar                                                  |
| `action.delete`                                        | Eliminar                                                |
| `action.confirm`                                       | Confirmar                                               |

## Validation

Sin formulario en esta página.
