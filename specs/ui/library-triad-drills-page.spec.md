# LibraryTriadDrillsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-triad-drills-page`
- **File**: `frontend/src/app/infrastructure/library/library-triad-drills-page.component.ts`
- **Route**: `/library/triad-drills`

## Purpose

Lists and manages the `TriadDrill` library — configurations for practicing diatonic triad progressions with real fingering, backing the `triad_changes` ExerciseType. Same structural pattern as `library-degrees-drills-page`.

## State

```ts
allDrills = signal<TriadDrill[]>([])
availableScales = signal<Scale[]>([])
loading = signal(false)
searchQuery = signal('')
selectedAdvanceModes = signal<Set<'bpm' | 'manual'>>(new Set())

filteredDrills = computed<TriadDrill[]>(() => {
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

scaleNameById = computed<Map<string, string>>(
  () => new Map(availableScales().map((s) => [s.id, s.name])),
)

triadDrillService = inject(TriadDrillService)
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

  aside.filter-panel
    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click)="clearFilters()"
        → 'library.triad_drill.filter.clear' | translate

    div.filter-section
      span.filter-section-title → 'library.triad_drill.filter.advance_mode' | translate
      div.quality-chips
        @for (mode of ['bpm', 'manual']; track mode) {
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
            (click)="toggleAdvanceMode(mode)"
            → ('library.triad_drill.advance.' + mode) | translate
        }

  div.main-area
    div.page-header
      div.header-text
        h1.page-title → 'library.triad_drill.title' | translate
        p.page-subtitle → 'library.triad_drill.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.triad_drill.new' | translate
          (onClick): router.navigate(['/library/triad-drills/new'])

    div.search-bar
      input pInputText class="search-input"
        [placeholder]: 'library.triad_drill.search_placeholder' | translate
        [ngModel]: searchQuery()
        (ngModelChange): searchQuery.set($event)

    @if (loading()) {
      @for (_ of [1,2,3,4,5]; track _) {
        p-skeleton height="68px" styleClass="w-full mb-2"
      }
    } @else if (filteredDrills().length === 0) {
      p-message severity="info"
        [text]: hasActiveFilters() ? ('library.triad_drill.empty_filtered' | translate) : ('library.triad_drill.empty' | translate)
    } @else {
      div.drill-list
        @for (drill of filteredDrills(); track drill.id) {
          div.drill-row
            div.drill-row__info
              span.drill-row__name → drill.name
              div.drill-row__tags
                p-tag [value]="scaleNameById().get(drill.scaleId) ?? drill.scaleId" severity="secondary"
                p-tag [value]="('library.triad_drill.advance.' + drill.advanceMode) | translate" severity="info"
                p-tag [value]="drill.selectedDegrees.length + ' ' + ('library.triad_drill.degrees_count_label' | translate)" severity="secondary"
                p-tag [value]="('library.triad_drill.inversion_mode.' + drill.inversionMode) | translate" severity="secondary"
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

- **ngOnInit()**: `loadData()`.
- **loadData()**: `loading.set(true)`. `Promise.all([TriadDrillService.getAll(), ScaleService.getAll()])` → `allDrills.set(drills)`, `availableScales.set(scales)`. On error: `messageService.add({ severity: 'error', detail: t.instant('library.triad_drill.load_error') })`. `loading.set(false)` (finally).
- **toggleAdvanceMode(mode)**: new Set from `selectedAdvanceModes()`, add/remove, `selectedAdvanceModes.set(newSet)`.
- **clearFilters()**: `searchQuery.set('')`. `selectedAdvanceModes.set(new Set())`.
- **editDrill(drill)**: `router.navigate(['/library/triad-drills', drill.id, 'edit'])`.
- **confirmDelete(drill)**: `ConfirmationService.confirm` with `message: t.instant('library.triad_drill.delete_confirm', { name: drill.name })`, `header: t.instant('action.confirm')`, `icon: 'pi pi-exclamation-triangle'`, `acceptButtonStyleClass: 'p-button-danger'`. On confirm: `TriadDrillService.delete(drill.id)` → `loadData()`. On error: `messageService.add({ severity: 'error', detail: t.instant('library.triad_drill.delete_error') })`.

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

5 `p-skeleton height="68px" styleClass="w-full mb-2"`. Error: `p-toast severity="error"`.

## Empty states

- **No drills, no active filters**: `p-message severity="info"` with `'library.triad_drill.empty'`.
- **No results with active filters**: `p-message severity="info"` with `'library.triad_drill.empty_filtered'`.

## CSS classes

Identical to `library-degrees-drills-page`'s own (`.page-layout`, `.filter-panel`, `.filter-section`, `.filter-section-title`, `.clear-btn`, `.quality-chips`, `.quality-chip`, `.main-area`, `.page-header`, `.header-text`, `.page-title`, `.page-subtitle`, `.header-actions`, `.search-bar`, `.search-input`, `.drill-list`, `.drill-row`, `.drill-row__info`, `.drill-row__name`, `.drill-row__tags`, `.drill-row__actions`, plus the same `@media (max-width: 767px)` block) — see that spec for the full CSS block, reused verbatim with no changes.

## i18n keys

| Key                                            | Spanish                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `library.triad_drill.title`                    | Progresiones diatónicas de tríadas                                    |
| `library.triad_drill.subtitle`                 | Configuraciones para practicar tríadas diatónicas con digitación real |
| `library.triad_drill.new`                      | Nueva progresión de tríadas                                           |
| `library.triad_drill.search_placeholder`       | Buscar progresión...                                                  |
| `library.triad_drill.empty`                    | No hay progresiones de tríadas. Crea la primera.                      |
| `library.triad_drill.empty_filtered`           | No hay progresiones que coincidan con los filtros.                    |
| `library.triad_drill.load_error`               | Error al cargar las progresiones de tríadas                           |
| `library.triad_drill.delete_confirm`           | ¿Eliminar la progresión «{{name}}»?                                   |
| `library.triad_drill.delete_error`             | Error al eliminar la progresión                                       |
| `library.triad_drill.filter.clear`             | Limpiar filtros                                                       |
| `library.triad_drill.filter.advance_mode`      | Modo de avance                                                        |
| `library.triad_drill.advance.bpm`              | BPM                                                                   |
| `library.triad_drill.advance.manual`           | Manual                                                                |
| `library.triad_drill.degrees_count_label`      | grados                                                                |
| `library.triad_drill.inversion_mode.fixed`     | Inversión fija                                                        |
| `library.triad_drill.inversion_mode.all_three` | Las 3 inversiones                                                     |

`library.triad_drill.inversion_mode.closest` (voice leading) is intentionally not listed yet — added in the follow-up issue that implements that third `inversionMode`; see `library-triad-drill-form-page.spec.md`'s own note on the same split.

## Validation

No form on this page.
