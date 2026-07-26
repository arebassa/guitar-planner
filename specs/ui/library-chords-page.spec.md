# LibraryChordsPage

Rewritten to match the current implementation (`app-index-shell`/`app-row-card`/`app-grid-card`, per ADR-0059/0060/0061 — the previous version of this spec was stale, still describing pre-unification bespoke markup) and adds the CAGED-completion summary/filter from ADR-0062.

## Metadata

- **Type**: page
- **Selector**: `app-library-chords-page`
- **File**: `frontend/src/app/infrastructure/library/library-chords-page.component.ts`
- **Route**: `/library/chords`

## Purpose

Página de gestión de la biblioteca de acordes. Lista todos los acordes con panel de filtros lateral (raíz, calidad, dificultad, tags, y ahora completitud CAGED), modo dual lista/cuadrícula vía `app-index-shell`, y acciones Ver/Editar/Duplicar/Eliminar. Cada acorde muestra cuántas digitaciones tiene y cuántas de las 5 formas CAGED (C, A, G, E, D) están cubiertas, para identificar de un vistazo — y con el nuevo filtro, aislar de un clic — qué acordes necesitan más digitaciones. Ver ADR-0054 (origen de `cagedShape`) y ADR-0062 (esta funcionalidad).

## State

- `allChords = signal<Chord[]>([])` — lista completa cargada de la API (ahora incluye `fingeringsCount`/`cagedShapesCovered` por acorde)
- `allTags = signal<string[]>([])` — tags distintos de todos los acordes
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (real-time)
- `selectedRootNaturals = signal<Set<string>>(new Set())`
- `selectedRootModifiers = signal<Set<'#' | 'b'>>(new Set())`
- `selectedRoots = computed<Set<string>>(...)` — combina naturals × modifiers
- `selectedQualities = signal<Set<string>>(new Set())`
- `selectedDifficulties = signal<Set<number>>(new Set())`
- `selectedTags = signal<Set<string>>(new Set())`
- `cagedIncompleteOnly = signal<boolean>(false)` — **NUEVO** — true = solo acordes con `cagedShapesCovered.length < 5`
- `viewMode = signal<'list' | 'grid'>('list')`
- `filteredChords = computed<Chord[]>(...)` — AND de todos los filtros activos + búsqueda, incluido `cagedIncompleteOnly`
- `hasActiveFilters = computed<boolean>(...)` — true si hay algún filtro (incluido `cagedIncompleteOnly`) o búsqueda activos
- `router = inject(Router)`, `chordService = inject(ChordService)` (privado), `confirmationService`/`messageService` (privados), `t = inject(TranslateService)` (privado)

## Domain model changes (ADR-0062)

`Chord` (backend `backend/src/domain/model/chord.entity.ts` y frontend `frontend/src/app/domain/chord.ts`) gana dos campos de solo lectura, calculados — no persistidos como columnas propias:

```ts
export interface Chord {
  id: string
  name: string
  root: string | null
  quality: string | null
  difficulty: number | null
  tags: string[]
  fingeringsCount: number // NUEVO — total de ChordFingering de este acorde
  cagedShapesCovered: CagedShapeLetter[] // NUEVO — letras únicas presentes (0–5), CagedShapeLetter de frontend/src/app/domain/chord-fingering.ts
}
```

`GET /library/chords` (`backend/src/infrastructure/entrypoints/routes/chord.routes.ts`, sin cambios de firma) y su adaptador (`backend/src/infrastructure/adapters/chord/database-chord.adapter.ts`) computan ambos campos en la misma consulta:

```ts
// DatabaseChordAdapter.findAll
const rows = await this.prisma.chord.findMany({
  where: query ? { name: { contains: query, mode: 'insensitive' } } : undefined,
  orderBy: { name: 'asc' },
  include: { fingerings: { select: { cagedShape: true } } }, // NUEVO
})
return rows.map((r) => this.toEntity(r))

// toEntity
fingeringsCount: row.fingerings.length,
cagedShapesCovered: [...new Set(row.fingerings.map((f) => f.cagedShape).filter((s): s is string => s !== null))],
```

`findById` (usado en la página de detalle/edición) recibe el mismo `include`/mapeo por consistencia, aunque esa página ya carga las digitaciones completas por separado vía `GET /library/chords/:chordId/fingerings` y no necesita estos dos campos — se incluyen solo para que el tipo `Chord` sea uniforme en toda la app.

## Constants

```typescript
const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const

const ROOT_MODIFIERS = [
  { value: '#', label: '#' },
  { value: 'b', label: '♭' },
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

app-index-shell
  titleKey="library.chord.title"
  subtitleKey="library.chord.subtitle"
  searchPlaceholderKey="library.chord.search_placeholder"
  emptyKey="library.chord.empty"
  emptyFilteredKey="library.chord.empty_filtered"
  clearFiltersKey="library.chord.filter.clear"
  newLabelKey="library.chord.new"
  viewGridAriaLabelKey="library.chord.view_grid"
  viewListAriaLabelKey="library.chord.view_table"
  [viewMode]="viewMode()"
  [loading]="loading()"
  [hasItems]="filteredChords().length > 0"
  [hasActiveFilters]="hasActiveFilters()"
  [searchQuery]="searchQuery()"
  skeletonHeight="44px"
  (viewModeChange)="viewMode.set($event)"
  (searchQueryChange)="searchQuery.set($event)"
  (clearFilters)="clearFilters()"
  (create)="router.navigate(['/library/chords/new'])"

  div[filters]
    app-filter-section storageNamespace="library.chords" sectionKey="root" labelKey="library.chord.filter.root" [summary]="selectedRoots().size || null"
      div.root-filter
        div.root-modifier-col
          @for (mod of rootModifiers; track mod.value) {
            button.modifier-btn [class.modifier-btn--active]="selectedRootModifiers().has(mod.value)" (click)="toggleRootModifier(mod.value)"  {{ mod.label }}
          }
        div.root-notes-grid
          @for (note of naturalNotes; track note) {
            button.root-btn [class.root-btn--active]="selectedRootNaturals().has(note)" (click)="toggleRootNatural(note)"  {{ note }}
          }

    app-filter-section storageNamespace="library.chords" sectionKey="quality" labelKey="library.chord.filter.quality" [summary]="selectedQualities().size || null"
      @for (group of qualityGroups; track group.key) {
        span.filter-group-label  {{ group.labelKey | translate }}
        div.quality-chips
          @for (q of group.values; track q) {
            button.quality-chip [class.quality-chip--active]="selectedQualities().has(q)" (click)="toggleQuality(q)"
              {{ q === 'major' ? ('library.chord.quality.major' | translate) : q }}
          }
      }

    app-filter-section storageNamespace="library.chords" sectionKey="difficulty" labelKey="filter.difficulty" [summary]="selectedDifficulties().size || null"
      app-difficulty-filter [selectedDifficulties]="selectedDifficulties()" (difficultyToggled)="toggleDifficulty($event)"

    @if (allTags().length > 0) {
      app-filter-section storageNamespace="library.chords" sectionKey="tags" labelKey="library.chord.filter.tags" [summary]="selectedTags().size || null"
        div.tag-chips
          @for (tag of allTags(); track tag) {
            button.tag-chip [class.tag-chip--active]="selectedTags().has(tag)" (click)="toggleTag(tag)"  {{ tag }}
          }
    }

    // NUEVO — filtro de completitud CAGED
    div.filter-divider
    div.filter-check-row (click)="onCagedToggleRowClick($event)"
      p-toggleswitch [ngModel]="cagedIncompleteOnly()" (ngModelChange)="cagedIncompleteOnly.set($event)"
      span  {{ 'library.chord.filter.caged_incomplete' | translate }}

  ng-container[index-content]
    @if (viewMode() === 'list') {
      div.chord-list
        @for (chord of filteredChords(); track chord.id) {
          app-row-card [title]="chord.name" [metaChips]="chordMetaChips(chord)" [actions]="chordActions(chord)" (rowClick)="viewDetail(chord)"
        }
    } @else {
      div.chord-grid
        @for (chord of filteredChords(); track chord.id) {
          app-grid-card [title]="chord.name" [metaChips]="chordMetaChips(chord)" [actions]="chordActions(chord)" (cardClick)="viewDetail(chord)"
        }
    }
```

`div.filter-check-row` **no** es un `<label>` — es un `<div>` con un manejador de clic guardado, per ADR-0062: clicar el interruptor o el texto activa el filtro; el navegador ya no reenvía un clic nativo duplicado al `<input>` interno de `p-toggleswitch`.

## Interactions

Sin cambios respecto a la implementación existente (`ngOnInit`, `loadData`, `toggleRootNatural/Modifier/Quality/Difficulty/Tag`, `viewDetail`, `editChord`, `onDuplicate`, `confirmDelete`, `stars`), salvo:

- **`filteredChords`** (computed): AND de todos los filtros existentes **más** `if (cagedIncompleteOnly() && chord.cagedShapesCovered.length === 5) return false`.
- **`hasActiveFilters`** (computed): gana `|| this.cagedIncompleteOnly()`.
- **`clearFilters()`**: gana `this.cagedIncompleteOnly.set(false)`.
- **`chordMetaChips(chord)`**: gana dos entradas nuevas, insertadas justo después de la estrella de dificultad y antes del bucle de tags:
  ```ts
  chips.push({ label: `${chord.fingeringsCount} digitaciones` })
  chips.push({ label: `${chord.cagedShapesCovered.length}/5 CAGED` })
  ```
  Sin `severity` en ninguno de los dos (texto plano, neutro — ver ADR-0062: la forma de encontrar los incompletos es el filtro, no un color). Se usan tanto en `app-row-card` como en `app-grid-card` — ambos modos comparten la misma función `chordMetaChips`, así que no hace falta una variante `chordGridMetaChips` distinta (a diferencia de otras páginas de `/library/*`, esta ya usaba una única función para los dos modos).
- **`onCagedToggleRowClick(event: MouseEvent)`** — **NUEVO**:
  ```ts
  onCagedToggleRowClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('p-toggleswitch')) return
    this.cagedIncompleteOnly.update((v) => !v)
  }
  ```
  El guard evita el doble disparo: si el clic ya se originó dentro del propio `p-toggleswitch`, ese componente ya gestionó su propio toggle vía su listener de host — el manejador del `div` solo actúa cuando el clic viene de fuera del interruptor (el texto).

## Layout

Sin cambios: `.page-layout` (flex, panel 240px + área principal), `.filter-panel` sticky, `.main-area` con header/búsqueda/contenido. El nuevo `.filter-check-row` se añade al final del panel de filtros, tras `.filter-divider`.

## Responsive

| Element             | Mobile (< 768px)                                                                          | Desktop (≥ 768px)      |
| ------------------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| `.page-layout`      | `flex-direction: column`                                                                  | `flex-direction: row`  |
| `.filter-panel`     | `width: 100%; position: static; height: auto`                                             | `width: 240px; sticky` |
| `.main-area`        | `padding: 16px`                                                                           | `padding: 24px`        |
| `.page-header`      | `flex-direction: column; gap: 12px`                                                       | `flex-direction: row`  |
| `app-row-card` meta | oculta bajo 768px (comportamiento propio del componente, ver `specs/ui/row-card.spec.md`) | visible                |
| `.filter-check-row` | sin cambios — igual en ambos breakpoints                                                  | igual                  |

## Loading state

Delegado a `app-index-shell`: `[loading]="loading()"`, `skeletonHeight="44px"`, 5 skeletons por defecto. Error de carga → `p-toast severity="error"` con `library.chord.load_error`.

## Empty states

Delegado a `app-index-shell`: `library.chord.empty` sin filtros activos, `library.chord.empty_filtered` con filtros o búsqueda activos (incluye el caso de que `cagedIncompleteOnly` sea el único filtro activo y no haya acordes incompletos).

## CSS classes

Sin cambios respecto a las clases ya existentes en el componente (`.page-layout`, `.filter-panel`, `.filter-group-label`, `.quality-chips`/`.quality-chip`(`--active`), `.tag-chips`/`.tag-chip`(`--active`), `.filter-divider`, `.clear-btn`(`.active`), `.root-filter`/`.root-modifier-col`/`.root-notes-grid`/`.root-btn`(`--active`)/`.modifier-btn`(`--active`), `.main-area`, `.page-header`, `.header-text`, `.page-title`, `.page-subtitle`, `.header-actions`, `.search-bar`/`.search-input`, `.chord-list`, `.chord-grid`) — todas ya definidas en `library-chords-page.component.ts`. Se añade una:

```css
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
```

(Ya existía en la hoja de estilos del componente — declarada pero sin usar en el template hasta ahora. Este spec la pone en uso por primera vez.)

`.chord-row`/`.chord-row__*`/`.chord-card`/`.chord-card__*`/`.chord-tag` **no existen** en la implementación actual — pertenecían al diseño bespoke pre-unificación que describía la versión anterior de este spec. El look de fila/tarjeta lo poseen por completo `app-row-card`/`app-grid-card` (ver `specs/ui/row-card.spec.md`/`specs/ui/grid-card.spec.md`), no este componente.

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
| `library.chord.filter.caged_incomplete` | **NUEVO** — CAGED incompleto                                            |

Los dos textos de los chips nuevos ("N digitaciones", "X/5 CAGED") **no** son claves i18n — se construyen directamente en `chordMetaChips()` como el resto de chips numéricos ya existentes en la app (p.ej. "N acordes" en `library-chord-progressions-page`), sin distinción singular/plural, siguiendo el mismo patrón ya establecido.

## Validation

No aplica — página de listado, sin formulario propio.
