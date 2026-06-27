# LibraryChordProgressionsPage

## Metadata

- **Type**: page
- **Selector**: `app-library-chord-progressions-page`
- **File**: `frontend/src/app/infrastructure/library/library-chord-progressions-page.component.ts`
- **Route (list)**: `/library/chord-progressions`
- **Route (create)**: `/library/chord-progressions/new`
- **Route (edit)**: `/library/chord-progressions/:id/edit`

## Purpose

Página de gestión de la biblioteca de progresiones de acordes. Lista las progresiones existentes con panel de filtros lateral (tonalidad, número de acordes) y buscador por nombre. Permite crear, editar y eliminar.

## Componente de formulario

Los campos de la progresión (nombre, lista de acordes, tonalidad) los renderiza `ChordProgressionFormComponent`. Ver `specs/ui/chord-progression-form.spec.md`.

## State (página de lista)

- `allProgressions = signal<ChordProgression[]>([])` — lista completa cargada de la API
- `loading = signal(false)`
- `searchQuery = signal('')` — filtro por nombre (tiempo real)
- `selectedKeys = signal<Set<string>>(new Set())` — tonalidades seleccionadas (multi-select)
- `selectedLengths = signal<Set<string>>(new Set())` — longitudes seleccionadas: '2', '3', '4', '5+' (multi-select)
- `filteredProgressions = computed<ChordProgression[]>(...)` — AND de todos los filtros activos
- `hasActiveFilters = computed<boolean>(...)` — true si hay algún filtro o búsqueda activos
- `chordProgressionService = inject(ChordProgressionService)`
- `chordService = inject(ChordService)`
- `router = inject(Router)`
- `confirmationService = inject(ConfirmationService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const LENGTH_OPTIONS = ['2', '3', '4', '5+'] as const
type LengthFilter = (typeof LENGTH_OPTIONS)[number]

function lengthCategory(prog: ChordProgression): LengthFilter {
  const n = prog.chords.length
  if (n >= 5) return '5+'
  return String(n) as LengthFilter
}
```

## State (página de formulario)

- `progression = signal<ChordProgression | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.progression() !== null)`
- `form = new FormGroup({ ...createChordProgressionFormControls() })`
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `chordProgressionService = inject(ChordProgressionService)`
- `router = inject(Router)`

## Template — Lista (`/library/chord-progressions`)

```
p-toast
p-confirmdialog

div.page-layout

  // PANEL LATERAL — filtros
  aside.filter-panel

    div.filter-section
      button.clear-btn [class.active]="hasActiveFilters()" (click): clearFilters()
        → 'library.chord_progression.filter.clear' | translate

    // Filtro por tonalidad — componente compartido de raíces
    div.filter-section
      span.filter-section-title → 'library.chord_progression.filter.key' | translate
      app-root-filter
        [selectedRoots]="selectedKeys()"
        (rootToggled)="toggleKey($event)"

    // Filtro por número de acordes — chips
    div.filter-section
      span.filter-section-title → 'library.chord_progression.filter.length' | translate
      div.length-chips
        @for opt of lengthOptions; track opt
          button.quality-chip type="button"
            [class.quality-chip--active]="selectedLengths().has(opt)"
            (click): toggleLength(opt)
            → opt

  // ÁREA PRINCIPAL
  div.main-area

    // Cabecera de página
    div.page-header
      div.header-text
        h1.page-title → 'library.chord_progression.title' | translate
        p.page-subtitle → 'library.chord_progression.subtitle' | translate
      div.header-actions
        p-button icon="pi pi-plus"
          [label]: 'library.chord_progression.new' | translate
          (onClick): router.navigate(['/library/chord-progressions/new'])

    // Barra de búsqueda
    div.search-bar
      input pInputText class="search-input"
        [placeholder]="'library.chord_progression.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="searchQuery.set($event)"

    @if loading()
      @for _ of [1, 2, 3]; track $index
        p-skeleton height="60px" styleClass="w-full"

    @else if filteredProgressions().length === 0
      p-message severity="info"
        [text]: allProgressions().length === 0
          ? ('library.chord_progression.empty' | translate)
          : ('library.chord_progression.empty_filtered' | translate)

    @else
      div.progression-list
        @for prog of filteredProgressions(); track prog.id
          div.progression-card
            div.progression-card__info
              span.progression-name {{ prog.name }}
              div.progression-chords
                @for ref of prog.chords; track ref.chordId
                  p-tag [value]: chordNameById(ref.chordId) severity: "secondary"
              @if prog.key
                span.progression-key {{ prog.key }}
            div.progression-card__actions
              p-button [text] icon="pi pi-pencil"
                [ariaLabel]: 'action.edit' | translate
                (onClick): router.navigate(['/library/chord-progressions', prog.id, 'edit'])
              p-button [text] severity="danger" icon="pi pi-trash"
                [ariaLabel]: 'action.delete' | translate
                (onClick): confirmDelete(prog)
```

## Template — Formulario (`/library/chord-progressions/new` y `/:id/edit`)

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left" (onClick): navigateBack()
    h1.page-title
      @if isEditMode()  → progression().name
      @else             → i18n: 'library.chord_progression.new'
    p-button [primary]
      label: i18n: 'action.save'
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()

  app-validation-summary [items]: pendingValidations() [visible]: isTouched() && form.invalid

div.page-content
  p-card
    app-chord-progression-form
      [form]: form
      (touched): isTouched.set(true)
```

## Interactions (lista)

- **ngOnInit**: llama `loadData()`.
- **loadData()**: carga en paralelo `ChordProgressionService.getAll()` → `allProgressions.set(...)` y `ChordService.search('')` → popula `chordNameCache`. En error: `p-toast severity="error"` con `i18n: 'library.chord_progression.load_error'`.
- **filteredProgressions** (computed): AND de:
  1. `searchQuery` sobre `prog.name` (insensible a mayúsculas).
  2. `selectedKeys`: si el Set no está vacío, `prog.key` debe estar en el Set (las que tienen `key: null` quedan excluidas).
  3. `selectedLengths`: si el Set no está vacío, `lengthCategory(prog)` debe estar en el Set.
- **hasActiveFilters** (computed): true si `searchQuery().trim().length > 0` o `selectedKeys().size > 0` o `selectedLengths().size > 0`.
- **toggleKey(note)**: crea nuevo Set a partir de `selectedKeys()`, añade o elimina la nota, actualiza el signal.
- **toggleLength(opt)**: crea nuevo Set a partir de `selectedLengths()`, añade o elimina el valor, actualiza el signal.
- **clearFilters()**: resetea `searchQuery` a `''`, `selectedKeys` a `new Set()`, `selectedLengths` a `new Set()`.
- **chordNameById(id)**: resuelve el nombre desde `chordNameCache` (Map local).
- **confirmDelete(prog)**: `ConfirmationService.confirm` con mensaje `i18n: 'library.chord_progression.delete_confirm'` (interpolando `prog.name`) → en confirmar: `ChordProgressionService.delete(prog.id)` → recarga lista. Si hay ejercicios que lo referencian, muestra `p-toast severity="warn"` con `i18n: 'library.chord_progression.delete_warn_exercises'`. En error: `p-toast severity="error"` con `i18n: 'library.chord_progression.delete_error'`.

## Interactions (formulario)

- **onSave()**: llama `ChordProgressionService.create(payload)` o `ChordProgressionService.update(id, payload)`. En éxito: navega a `/library/chord-progressions`. En error: `p-toast severity="error"`.
- **navigateBack()**: `router.navigate(['/library/chord-progressions'])`.

## Layout

- `.page-layout`: `display: flex; min-height: calc(100vh - var(--topnav-height, 56px));`
- `aside.filter-panel`: `width: 240px; flex-shrink: 0; padding: 24px 16px; position: sticky; top: var(--topnav-height, 56px); align-self: flex-start; height: calc(100vh - var(--topnav-height, 56px)); overflow-y: auto; border-right: 1px solid var(--surface-border);`
- `.main-area`: `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; padding: 24px;`
- `.page-header`: `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;`

## Responsive

| Elemento              | Móvil (< 768px)                                                                                                   | Escritorio (≥ 768px)   |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `.page-layout`        | `flex-direction: column`                                                                                          | `flex-direction: row`  |
| `.filter-panel`       | `width: 100%; position: static; height: auto; border-right: none; border-bottom: 1px solid var(--surface-border)` | `width: 240px; sticky` |
| `.progression-chords` | `display: none`                                                                                                   | visible                |
| `.main-area`          | `padding: 16px`                                                                                                   | `padding: 24px`        |
| `.page-header`        | `flex-direction: column; gap: 12px`                                                                               | `flex-direction: row`  |

## Loading state

`@if loading()` muestra 3 `p-skeleton height="60px"`. Error en carga → `p-toast severity="error"`.

## Empty states

- **Sin progresiones en la API**: `p-message severity="info"` con `'library.chord_progression.empty'`.
- **Sin resultados tras filtrar**: `p-message severity="info"` con `'library.chord_progression.empty_filtered'`.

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
.length-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
/* .quality-chip and .quality-chip--active reuse the shared pattern from library-chords-page */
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
.progression-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.progression-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
}
.progression-card__info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.progression-name {
  font-weight: 600;
}
.progression-chords {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.progression-key {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.progression-card__actions {
  display: flex;
  gap: 4px;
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
  .progression-chords {
    display: none;
  }
}
```

## i18n keys

| Key                                               | Spanish                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `library.chord_progression.title`                 | Progresiones de acordes                                                               |
| `library.chord_progression.subtitle`              | Gestiona tu biblioteca de progresiones de acordes                                     |
| `library.chord_progression.new`                   | Nueva progresión                                                                      |
| `library.chord_progression.search_placeholder`    | Buscar progresión...                                                                  |
| `library.chord_progression.empty`                 | No hay progresiones. Crea la primera.                                                 |
| `library.chord_progression.empty_filtered`        | No hay progresiones que coincidan con los filtros.                                    |
| `library.chord_progression.load_error`            | Error al cargar las progresiones                                                      |
| `library.chord_progression.delete_confirm`        | ¿Eliminar la progresión «{{name}}»?                                                   |
| `library.chord_progression.delete_error`          | Error al eliminar la progresión                                                       |
| `library.chord_progression.delete_warn_exercises` | La progresión fue eliminada. Los ejercicios que la referenciaban no se ven afectados. |
| `library.chord_progression.load_from`             | Cargar desde progresión                                                               |
| `library.chord_progression.save_as`               | Guardar como progresión                                                               |
| `library.chord_progression.save_and_continue`     | Guardar y continuar                                                                   |
| `library.chord_progression.loaded_from`           | Cargado desde progresión                                                              |
| `library.chord_progression.filter.clear`          | Limpiar filtros                                                                       |
| `library.chord_progression.filter.key`            | Tonalidad                                                                             |
| `library.chord_progression.filter.length`         | Número de acordes                                                                     |

## Validation (formulario)

- `{ key: 'validation.chord_progression.name_required', fieldId: 'field-progression-name' }` — nombre vacío
- `{ key: 'validation.chord_progression.chords_required', fieldId: 'field-progression-chords' }` — menos de 2 acordes
