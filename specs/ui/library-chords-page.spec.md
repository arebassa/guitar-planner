# LibraryChordsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chords-page`
- **File**: `frontend/src/app/infrastructure/library/library-chords-page.component.ts`
- **Route**: `/library/chords`

## Purpose

Página de gestión de la biblioteca de acordes. Lista todos los acordes con panel de filtros lateral (raíz, calidad, dificultad, tags), modo dual lista/cuadrícula y acciones Ver/Editar/Duplicar/Eliminar.

## State

- `allChords = signal<Chord[]>([])` — lista completa cargada de la API
- `allTags = signal<string[]>([])` — tags distintos de todos los acordes
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (real-time)
- `selectedRoots = signal<Set<string>>(new Set())` — raíces seleccionadas (multi-select)
- `selectedQualities = signal<Set<string>>(new Set())` — calidades seleccionadas
- `selectedDifficulties = signal<Set<number>>(new Set())` — dificultades seleccionadas (1–5)
- `selectedTags = signal<Set<string>>(new Set())` — tags seleccionados
- `viewMode = signal<'table' | 'grid'>('table')` — modo de visualización; 'table' = lista de filas
- `filteredChords = computed<Chord[]>(...)` — AND de todos los filtros activos + búsqueda
- `hasActiveFilters = computed<boolean>(...)` — true si hay algún filtro o búsqueda activos
- `chordService = inject(ChordService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const ROOTS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
] as const

const QUALITY_GROUPS = [
  {
    key: 'basic',
    labelKey: 'library.chord.filter.quality_basic',
    values: ['major', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus2', 'sus4'],
  },
  {
    key: 'extended',
    labelKey: 'library.chord.filter.quality_extended',
    values: ['m9', '9', '11', '13', 'add9', '6', 'm6', '7sus4'],
  },
  {
    key: 'altered',
    labelKey: 'library.chord.filter.quality_altered',
    values: ['7b5', '7#5', '7b9', '7#9', '7#11', '13b9', '13#9'],
  },
] as const
```

## Template

```
p-toast
p-confirmdialog

div.page-layout

  // LEFT PANEL — sticky filter sidebar
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.chord.filter.clear' | translate

    // Root filter — toggle buttons
    div.filter-section
      span.filter-section-title → 'library.chord.filter.root' | translate
      div.root-grid
        @for root of roots; track root
          button.root-btn type="button"
            [class.root-btn--active]="selectedRoots().has(root)"
            (click): toggleRoot(root)
            → root

    // Quality filter — toggle-button chips grouped
    div.filter-section
      span.filter-section-title → 'library.chord.filter.quality' | translate
      @for group of qualityGroups; track group.key
        span.filter-group-label → group.labelKey | translate
        div.quality-chips
          @for q of group.values; track q
            button.quality-chip type="button"
              [class.quality-chip--active]="selectedQualities().has(q)"
              (click): toggleQuality(q)
              → q === 'major' ? ('library.chord.quality.major' | translate) : q

    // Difficulty filter — star chips
    div.filter-section
      span.filter-section-title → 'filter.difficulty' | translate
      app-difficulty-filter
        [selectedDifficulties]: selectedDifficulties()
        (difficultyToggled): toggleDifficulty($event)

    // Tags filter — toggle-button chips (only if tags exist)
    @if allTags().length > 0
      div.filter-section
        span.filter-section-title → 'library.chord.filter.tags' | translate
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
        h1.page-title → 'library.chord.title' | translate
        p.page-subtitle → 'library.chord.subtitle' | translate
      div.header-actions
        @if viewMode() === 'table'
          p-button [text] severity="secondary" icon="pi pi-th-large"
            [ariaLabel]: 'library.chord.view_grid' | translate
            (onClick): viewMode.set('grid')
        @else
          p-button [text] severity="secondary" icon="pi pi-list"
            [ariaLabel]: 'library.chord.view_table' | translate
            (onClick): viewMode.set('table')
        p-button icon="pi pi-plus"
          [label]: 'library.chord.new' | translate
          (onClick): router.navigate(['/library/chords/new'])

    // Full-width search
    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.chord.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      p-skeleton height="44px" styleClass="w-full"  // × 5

    @else if filteredChords().length === 0
      p-message severity="info"
        [text]: allChords().length === 0
          ? ('library.chord.empty' | translate)
          : ('library.chord.empty_filtered' | translate)

    @else if viewMode() === 'table'
      // LIST MODE — card rows
      div.chord-list
        @for chord of filteredChords(); track chord.id
          div.chord-row
            span.chord-row__name → chord.name
            div.chord-row__meta
              @if chord.root
                p-tag [value]="chord.root" severity="secondary"
              @if chord.quality && chord.quality !== 'major'
                p-tag [value]="chord.quality" severity="secondary"
              @if chord.difficulty
                span → stars(chord.difficulty)
              @for tag of chord.tags; track tag
                p-tag [value]="tag" severity="contrast"
            div.chord-row__actions
              p-button [text] severity="secondary" icon="pi pi-eye"
                [ariaLabel]: 'action.view' | translate
                (onClick): viewDetail(chord)
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editChord(chord)
              p-button [text] severity="secondary" icon="pi pi-copy"
                [ariaLabel]: 'action.duplicate' | translate
                (onClick): onDuplicate(chord)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(chord)

    @else
      // GRID MODE — clickable cards with hover actions
      div.chord-grid
        @for chord of filteredChords(); track chord.id
          div.chord-card (click): viewDetail(chord)
            div.chord-card__header
              span.chord-card__name → chord.name
              @if chord.difficulty
                span.chord-card__diff → stars(chord.difficulty)
            @if chord.tags.length > 0
              div.chord-card__tags
                @for tag of chord.tags; track tag
                  span.chord-tag → tag
            div.chord-card__actions (click)="$event.stopPropagation()"
              p-button [text] severity="secondary" icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): editChord(chord)
              p-button [text] severity="secondary" icon="pi pi-copy"
                [ariaLabel]: 'action.duplicate' | translate
                (onClick): onDuplicate(chord)
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(chord)
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: carga en paralelo `ChordService.search('')` → `allChords.set(...)` y `ChordService.getTags()` → `allTags.set(...)`. En error: `p-toast severity="error"` con `i18n: 'library.chord.load_error'`.
- **filteredChords** (computed): AND de: `searchQuery` sobre `chord.name` (insensible a mayúsculas), `selectedRoots` sobre `chord.root`, `selectedQualities` sobre `chord.quality`, `selectedDifficulties` sobre `chord.difficulty`, `selectedTags` — todos los tags seleccionados deben estar en `chord.tags`.
- **hasActiveFilters** (computed): true si `searchQuery().length > 0` o cualquier Set de filtros tiene `size > 0`.
- **toggleRoot/Quality/Difficulty/Tag**: crea nuevo `Set` a partir del actual, añade o elimina el valor, actualiza el signal.
- **clearFilters()**: resetea `searchQuery` a `''` y todos los Sets a `new Set()`.
- **stars(n)**: retorna `'★'.repeat(n)`.
- **viewDetail(chord)**: `router.navigate(['/library/chords', chord.id])`.
- **editChord(chord)**: `router.navigate(['/library/chords', chord.id, 'edit'])`.
- **onDuplicate(chord)**: `ChordService.create({ name: t.instant('library.chord.duplicate_prefix') + ' ' + chord.name, root, quality, difficulty, tags })` → recarga lista + navega a `/library/chords/${new.id}/edit`. En error: `p-toast severity="error"` con `i18n: 'library.chord.duplicate_error'`.
- **confirmDelete(chord)**: `ConfirmationService` con mensaje `i18n: 'library.chord.delete_confirm'` (interpolando `chord.name`) → en confirmar: `ChordService.delete(chord.id)` → recarga lista. En error: `p-toast severity="error"` con `i18n: 'library.chord.delete_error'`.
- **Grid card click**: `viewDetail(chord)` — el div `chord-card__actions` para propagación con `$event.stopPropagation()`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 240px; flex-shrink: 0; padding: 24px 20px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto;`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 20px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`
- `.search-bar > .search-input`: `width: 100%`

## Responsive

| Element            | Mobile (< 768px)                              | Desktop (≥ 768px)      |
| ------------------ | --------------------------------------------- | ---------------------- |
| `.page-layout`     | `flex-direction: column`                      | `flex-direction: row`  |
| `.filter-panel`    | `width: 100%; position: static; height: auto` | `width: 240px; sticky` |
| `.chord-row__meta` | `display: none`                               | visible                |
| `.main-area`       | `padding: 16px`                               | `padding: 24px`        |
| `.page-header`     | `flex-direction: column; gap: 12px`           | `flex-direction: row`  |

## Loading state

`@if loading()` muestra 5 `p-skeleton height="44px" styleClass="w-full"`. Error en carga → `p-toast severity="error"`.

## Empty states

- **Sin acordes en la API**: `p-message severity="info"` con `'library.chord.empty'`.
- **Sin resultados tras filtrar**: `p-message severity="info"` con `'library.chord.empty_filtered'`.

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
.filter-group-label {
  display: block;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  font-style: italic;
  margin-bottom: 4px;
  margin-top: 8px;
}
.filter-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  cursor: pointer;
  user-select: none;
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
  margin-bottom: 4px;
}
.quality-chip {
  height: 28px;
  padding: 0 8px;
  min-width: 36px;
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
.chord-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chord-row {
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}
.chord-row__name {
  flex: 1;
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.chord-row__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.chord-row__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.chord-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
}
.chord-card {
  display: flex;
  flex-direction: column;
  padding: 16px 16px 8px;
  border: 1px solid var(--surface-border);
  border-radius: var(--radius);
  background: var(--surface-card);
  cursor: pointer;
  transition: border-color 0.15s;
  min-height: 110px;
}
.chord-card:hover {
  border-color: var(--primary-color);
}
.chord-card__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.chord-card__name {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--primary-color);
  line-height: 1.2;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chord-card__diff {
  font-size: 0.75rem;
  color: var(--text-color-secondary);
  flex-shrink: 0;
  letter-spacing: 0.05em;
}
.chord-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.chord-tag {
  font-size: 11px;
  border-radius: 10px;
  padding: 1px 8px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  color: var(--text-color-secondary);
}
.chord-card__actions {
  display: flex;
  gap: 2px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--surface-border);
  opacity: 0;
  transition: opacity 0.15s;
}
.chord-card:hover .chord-card__actions {
  opacity: 1;
}
```

## i18n keys

| Key                                     | Spanish                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `library.chord.title`                   | Acordes                                                                 |
| `library.chord.subtitle`                | Gestiona tu biblioteca de acordes                                       |
| `library.chord.new`                     | Nuevo acorde                                                            |
| `library.chord.empty`                   | No hay acordes. Crea el primero.                                        |
| `library.chord.empty_filtered`          | No hay acordes que coincidan con los filtros.                           |
| `library.chord.search_placeholder`      | Buscar acorde...                                                        |
| `library.chord.load_error`              | Error al cargar los acordes                                             |
| `library.chord.delete_error`            | Error al eliminar el acorde                                             |
| `library.chord.delete_confirm`          | ¿Eliminar el acorde «{{name}}»?                                         |
| `library.chord.duplicate_prefix`        | Copia de                                                                |
| `library.chord.duplicate_error`         | Error al duplicar el acorde                                             |
| `library.chord.view_grid`               | Ver en cuadrícula                                                       |
| `library.chord.view_table`              | Ver en tabla                                                            |
| `library.chord.filter.clear`            | Limpiar filtros                                                         |
| `library.chord.filter.root`             | Raíz                                                                    |
| `library.chord.filter.quality`          | Calidad                                                                 |
| `library.chord.filter.quality_basic`    | Básicas                                                                 |
| `library.chord.filter.quality_extended` | Extendidas                                                              |
| `library.chord.filter.quality_altered`  | Alteradas                                                               |
| `filter.difficulty`                     | Dificultad (clave compartida, ver `specs/ui/difficulty-filter.spec.md`) |
| `library.chord.filter.tags`             | Tags                                                                    |
| `library.chord.quality.major`           | mayor                                                                   |
