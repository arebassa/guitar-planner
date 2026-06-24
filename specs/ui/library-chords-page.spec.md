# LibraryChordsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chords-page`
- **File**: `frontend/src/app/infrastructure/library/library-chords-page.component.ts`
- **Route (list)**: `/library/chords`

## Purpose

Página de gestión de la biblioteca de acordes. Lista todos los acordes con panel de filtros (raíz, calidad, dificultad, tags), modo dual tabla/cuadrícula y acciones Ver/Editar/Duplicar/Eliminar.

## State

- `allChords = signal<Chord[]>([])` — lista completa cargada de la API
- `allTags = signal<string[]>([])` — tags distintos de todos los acordes
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (real-time)
- `selectedRoots = signal<Set<string>>(new Set())` — raíces seleccionadas (multi-select)
- `selectedQualities = signal<Set<string>>(new Set())` — calidades seleccionadas
- `selectedDifficulties = signal<Set<number>>(new Set())` — dificultades seleccionadas (1–5)
- `selectedTags = signal<Set<string>>(new Set())` — tags seleccionados
- `viewMode = signal<'table' | 'grid'>('table')` — modo de visualización
- `filteredChords = computed<Chord[]>(...)` — AND de todos los filtros activos + búsqueda
- `chordService = inject(ChordService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Roots constant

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
```

## Quality groups constant

```typescript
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

div.sticky-header
  div.sticky-header__bar
    h1 → 'library.chord.title' | translate
    div.header-actions
      p-button [text] icon="pi pi-th-large" *ngIf viewMode()==='table'
        aria-label: 'library.chord.view_grid' | translate
        (onClick): viewMode.set('grid')
      p-button [text] icon="pi pi-list" *ngIf viewMode()==='grid'
        aria-label: 'library.chord.view_table' | translate
        (onClick): viewMode.set('table')
      p-button [primary] icon="pi pi-plus"
        label: 'library.chord.new' | translate
        (onClick): router.navigate(['/library/chords/new'])

div.page-layout
  // LEFT PANEL — filters
  div.filter-panel
    button.filter-clear-btn (click): clearFilters()
      'library.chord.filter.clear' | translate

    // Root filter
    div.filter-section
      span.filter-section__title → 'library.chord.filter.root' | translate
      div.root-grid
        @for root of roots; track root
          button.root-btn
            [class.root-btn--active]="selectedRoots().has(root)"
            (click): toggleRoot(root)
            → root

    // Quality filter
    div.filter-section
      span.filter-section__title → 'library.chord.filter.quality' | translate
      @for group of qualityGroups; track group.key
        div.filter-group
          span.filter-group__label → group.labelKey | translate
          @for q of group.values; track q
            div.filter-checkbox
              p-checkbox
                [binary]=true
                [ngModel]="selectedQualities().has(q)"
                (ngModelChange)="toggleQuality(q)"
                inputId="q-{{ q }}"
              label for="q-{{ q }}" → quality display text (see i18n)

    // Difficulty filter
    div.filter-section
      span.filter-section__title → 'library.chord.filter.difficulty' | translate
      @for d of [1,2,3,4,5]; track d
        div.filter-checkbox
          p-checkbox
            [binary]=true
            [ngModel]="selectedDifficulties().has(d)"
            (ngModelChange)="toggleDifficulty(d)"
            inputId="diff-{{ d }}"
          label for="diff-{{ d }}" → '★'.repeat(d)

    // Tags filter
    @if allTags().length > 0
      div.filter-section
        span.filter-section__title → 'library.chord.filter.tags' | translate
        @for tag of allTags(); track tag
          div.filter-checkbox
            p-checkbox
              [binary]=true
              [ngModel]="selectedTags().has(tag)"
              (ngModelChange)="toggleTag(tag)"
              inputId="tag-{{ tag }}"
            label for="tag-{{ tag }}" → tag

  // MAIN AREA
  div.main-area
    // Search bar
    p-iconfield
      p-inputicon styleClass="pi pi-search"
      input pInputText
        [placeholder]="'library.chord.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      p-skeleton height="44px" styleClass="w-full"  // × 5

    @else if filteredChords().length === 0
      p-message severity="info"
        [text]: allChords().length === 0 ? ('library.chord.empty' | translate) : ('library.chord.empty_filtered' | translate)

    @else if viewMode() === 'table'
      // TABLE MODE
      p-table
        [value]="filteredChords()"
        sortField="name" [sortOrder]=1

        ng-template #header
          tr
            th pSortableColumn="name" → 'library.chord.col.name' | translate
            th → 'library.chord.col.root' | translate
            th → 'library.chord.col.quality' | translate
            th → 'library.chord.col.difficulty' | translate
            th → 'library.chord.col.tags' | translate
            th style="width:7rem"

        ng-template #body let-chord
          tr
            td → chord.name
            td → chord.root ?? '—'
            td → chord.quality ?? '—'
            td
              @if chord.difficulty
                span → '★'.repeat(chord.difficulty)
            td
              @for tag of chord.tags; track tag
                p-tag [value]="tag" severity="secondary"
            td style="text-align:right; white-space:nowrap"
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

        ng-template #emptymessage
          tr
            td colspan="6" style="text-align:center; padding:24px"
              p-message severity="info" [text]: 'library.chord.empty_filtered' | translate

    @else
      // GRID MODE
      div.chord-grid
        @for chord of filteredChords(); track chord.id
          div.chord-card
            div.chord-card__header
              span.chord-card__name {{ chord.name }}
              div.chord-card__actions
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
            @if chord.root || chord.quality
              span.chord-card__meta {{ chord.root }}{{ chord.quality && chord.quality !== 'major' ? ' ' + chord.quality : '' }}
            @if chord.difficulty
              p-tag severity="secondary" [value]="'★'.repeat(chord.difficulty)"
            @if chord.tags.length > 0
              div.chord-card__tags
                @for tag of chord.tags; track tag
                  span.chord-tag {{ tag }}
```

## Interactions

- **ngOnInit**: llama `loadData()`.
- **loadData()**: carga en paralelo `ChordService.search('')` → `allChords.set(...)` y `ChordService.getTags()` → `allTags.set(...)`. En error: `p-toast severity="error"` con `i18n: 'library.chord.load_error'`.
- **filteredChords** (computed): aplica todos los filtros en AND: searchQuery por `chord.name` (insensible a mayúsculas), selectedRoots por `chord.root`, selectedQualities por `chord.quality`, selectedDifficulties por `chord.difficulty`, selectedTags por `chord.tags.includes(tag)` (todos los tags seleccionados deben estar presentes).
- **toggleRoot(root)**: crea nuevo `Set` basado en `selectedRoots()`, añade o elimina `root`, llama `selectedRoots.set(...)`.
- **toggleQuality(q)**: igual con `selectedQualities`.
- **toggleDifficulty(d)**: igual con `selectedDifficulties`.
- **toggleTag(tag)**: igual con `selectedTags`.
- **clearFilters()**: resetea `searchQuery`, `selectedRoots`, `selectedQualities`, `selectedDifficulties`, `selectedTags` a valores iniciales.
- **viewDetail(chord)**: `router.navigate(['/library/chords', chord.id])`.
- **editChord(chord)**: `router.navigate(['/library/chords', chord.id, 'edit'])`.
- **onDuplicate(chord)**: llama `ChordService.create({ name: "${t.instant('library.chord.duplicate_prefix')} ${chord.name}", root: chord.root, quality: chord.quality, difficulty: chord.difficulty, tags: chord.tags })` → recarga lista + navega a `/library/chords/${new.id}/edit`. En error: `p-toast severity="error"` con `i18n: 'library.chord.duplicate_error'`.
- **confirmDelete(chord)**: `p-confirmdialog` con mensaje `i18n: 'library.chord.delete_confirm'` interpolando `chord.name` → en confirmar: `ChordService.delete(chord.id)` → recarga lista. En error: `p-toast severity="error"` con `i18n: 'library.chord.delete_error'`.

## Layout

### Page structure

- `.sticky-header` sticky top `var(--topnav-height, 56px)`.
- `.page-layout`: `display: flex; gap: 24px; padding: 24px;`
- `.filter-panel`: `width: 240px; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px;` — sin fondo, sin borde.
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px;`

### Sticky header

`height: auto; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15);`

### Filter panel

No background, no border. Secciones separadas por gap. Botón "Limpiar filtros" con `color: var(--primary-color); background: none; border: none; cursor: pointer; font-size: 0.875rem; padding: 0;`.

## Responsive

| Element         | Mobile (< 768px)         | Desktop (≥ 768px)     |
| --------------- | ------------------------ | --------------------- |
| `.page-layout`  | `flex-direction: column` | `flex-direction: row` |
| `.filter-panel` | `width: 100%`            | `width: 240px`        |
| Page padding    | `16px`                   | `24px`                |

## Loading state

`@if loading()` muestra 5 `p-skeleton height="44px"`. No hay estado de error de carga separado — el error se muestra como `p-toast`.

## Empty states

- **Sin acordes en la API**: `p-message severity="info"` con `'library.chord.empty'`.
- **Sin resultados tras filtrar**: `p-message severity="info"` con `'library.chord.empty_filtered'`.

## CSS classes

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px);
  z-index: 99;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.sticky-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  gap: 16px;
}
.sticky-header__bar h1 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  flex: 1;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.page-layout {
  display: flex;
  gap: 24px;
  padding: 24px;
}
.filter-panel {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.filter-clear-btn {
  background: none;
  border: none;
  color: var(--primary-color);
  cursor: pointer;
  font-size: 0.875rem;
  padding: 0;
  text-align: left;
}
.filter-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.filter-section__title {
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-color-secondary);
}
.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 4px;
}
.filter-group__label {
  font-size: 0.75rem;
  color: var(--text-color-secondary);
  font-style: italic;
}
.filter-checkbox {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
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
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.root-btn:hover:not(.root-btn--active) {
  border-color: var(--primary-color);
}
.root-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chord-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.chord-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.chord-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.chord-card__name {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--primary-color);
}
.chord-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.chord-card__meta {
  font-size: 0.8rem;
  color: var(--text-color-secondary);
}
.chord-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.chord-tag {
  font-size: 11px;
  border-radius: 10px;
  padding: 1px 8px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .page-layout {
    flex-direction: column;
    padding: 16px;
  }
  .filter-panel {
    width: 100%;
  }
}
```

## i18n keys

| Key                                     | Spanish                                       |
| --------------------------------------- | --------------------------------------------- |
| `library.chord.title`                   | Acordes                                       |
| `library.chord.new`                     | Nuevo acorde                                  |
| `library.chord.empty`                   | No hay acordes. Crea el primero.              |
| `library.chord.empty_filtered`          | No hay acordes que coincidan con los filtros. |
| `library.chord.search_placeholder`      | Buscar acorde...                              |
| `library.chord.load_error`              | Error al cargar los acordes                   |
| `library.chord.save_error`              | Error al guardar el acorde                    |
| `library.chord.delete_error`            | Error al eliminar el acorde                   |
| `library.chord.delete_confirm`          | ¿Eliminar el acorde «{{name}}»?               |
| `library.chord.duplicate_prefix`        | Copia de                                      |
| `library.chord.duplicate_error`         | Error al duplicar el acorde                   |
| `library.chord.view_grid`               | Ver en cuadrícula                             |
| `library.chord.view_table`              | Ver en tabla                                  |
| `library.chord.col.name`                | Nombre                                        |
| `library.chord.col.root`                | Raíz                                          |
| `library.chord.col.quality`             | Calidad                                       |
| `library.chord.col.difficulty`          | Dificultad                                    |
| `library.chord.col.tags`                | Tags                                          |
| `library.chord.filter.clear`            | Limpiar filtros                               |
| `library.chord.filter.root`             | Raíz                                          |
| `library.chord.filter.quality`          | Calidad                                       |
| `library.chord.filter.quality_basic`    | Básicas                                       |
| `library.chord.filter.quality_extended` | Extendidas                                    |
| `library.chord.filter.quality_altered`  | Alteradas                                     |
| `library.chord.filter.difficulty`       | Dificultad                                    |
| `library.chord.filter.tags`             | Tags                                          |
| `library.chord.quality.major`           | mayor                                         |
| `library.chord.quality.m`               | menor                                         |
| `library.chord.quality.7`               | 7                                             |
| `library.chord.quality.maj7`            | maj7                                          |
| `library.chord.quality.m7`              | m7                                            |
| `library.chord.quality.dim`             | dim                                           |
| `library.chord.quality.aug`             | aug                                           |
| `library.chord.quality.sus2`            | sus2                                          |
| `library.chord.quality.sus4`            | sus4                                          |
| `library.chord.quality.m9`              | m9                                            |
| `library.chord.quality.9`               | 9                                             |
| `library.chord.quality.11`              | 11                                            |
| `library.chord.quality.13`              | 13                                            |
| `library.chord.quality.add9`            | add9                                          |
| `library.chord.quality.6`               | 6                                             |
| `library.chord.quality.m6`              | m6                                            |
| `library.chord.quality.7sus4`           | 7sus4                                         |
| `library.chord.quality.7b5`             | 7b5                                           |
| `library.chord.quality.7#5`             | 7#5                                           |
| `library.chord.quality.7b9`             | 7b9                                           |
| `library.chord.quality.7#9`             | 7#9                                           |
| `library.chord.quality.7#11`            | 7#11                                          |
| `library.chord.quality.13b9`            | 13b9                                          |
| `library.chord.quality.13#9`            | 13#9                                          |
