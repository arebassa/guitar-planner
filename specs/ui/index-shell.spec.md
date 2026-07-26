# IndexShellComponent

First spec written for this component — it predates the `/spec-ui` practice. Documents the component exactly as implemented today (renamed per ADR-0061), since it was already correct and only needed a name change plus a new consumer.

## Metadata

- **Type**: component
- **Selector**: `app-index-shell`
- **File**: `frontend/src/app/infrastructure/shared/index-shell.component.ts` (renamed from `library-index-shell.component.ts`)
- **Used by**: same 11 `/library/*` pages as `app-row-card`/`app-grid-card`, plus — new in this spec — `exercises-page` (see `specs/ui/exercises-page.spec.md`)

## Purpose

Shell reutilizable para páginas de listado: cabecera (título/subtítulo/buscador/toggle grid-lista/botón nuevo), panel de filtros lateral, estado de carga (skeletons), estado vacío, y el contenido de la lista propiamente dicho — todo vía slots proyectados (`[filters]`, `[header-actions]`, `[index-content]`) más inputs tipados para el resto. No es específico de biblioteca — `exercises-page` es su primer consumidor fuera de `/library/*`, sin requerir ningún cambio en el componente (ver ADR-0061).

## Inputs / Outputs

```ts
@Input({ required: true }) titleKey = ''
@Input({ required: true }) subtitleKey = ''
@Input({ required: true }) searchPlaceholderKey = ''
@Input({ required: true }) emptyKey = ''
@Input({ required: true }) emptyFilteredKey = ''
@Input({ required: true }) clearFiltersKey = ''
@Input() newLabelKey = ''                          // vacío = sin botón "nuevo"
@Input() viewMode: 'list' | 'grid' = 'list'
@Input() loading = false
@Input() hasItems = false                            // controla el estado vacío — ver nota exercises-page
@Input() hasActiveFilters = false
@Input() searchQuery = ''
@Input() skeletonRows = 5
@Input() skeletonHeight = '60px'
@Input() showSearch = true
@Input() showViewToggle = true                       // exercises-page lo deja en true (ganará modo grid)
@Input() showClearFilters = true
@Input() viewGridAriaLabelKey = 'library.view_grid'   // exercises-page pasa 'exercise.view_grid' (nueva key)
@Input() viewListAriaLabelKey = 'library.view_list'   // exercises-page pasa 'exercise.view_list' (nueva key)
@Output() readonly searchQueryChange = new EventEmitter<string>()
@Output() readonly clearFilters = new EventEmitter<void>()
@Output() readonly viewModeChange = new EventEmitter<'list' | 'grid'>()
@Output() readonly create = new EventEmitter<void>()
```

`create` es genérico — no asume una navegación directa. En `/library/*` casi todas las páginas hacen `router.navigate([...875, 'new'])`; `exercises-page` en cambio hace `showTypeDialog = true` para abrir `<app-exercise-type-select-dialog>` (comportamiento ya existente, sin cambios).

## State (interno)

```ts
get skeletonRowsArray(): unknown[] {
  return Array.from({ length: this.skeletonRows })
}
```

## Template

```
div.index-shell
  aside.index-shell__filters
    @if (showClearFilters) {
      button.index-shell__clear-btn [class.active]="hasActiveFilters || searchQuery.length > 0"
        (click): clearFilters.emit()
        {{ clearFiltersKey | translate }}
    }
    ng-content select="[filters]"

  main.index-shell__main
    div.index-shell__header
      div.index-shell__header-text
        h1.index-shell__title  {{ titleKey | translate }}
        p.index-shell__subtitle  {{ subtitleKey | translate }}
      div.index-shell__header-actions
        @if (showViewToggle) {
          @if (viewMode === 'list') {
            p-button [text]="true" severity="secondary" icon="pi pi-th-large"
              [ariaLabel]="viewGridAriaLabelKey | translate"
              (onClick): viewModeChange.emit('grid')
          } @else {
            p-button [text]="true" severity="secondary" icon="pi pi-list"
              [ariaLabel]="viewListAriaLabelKey | translate"
              (onClick): viewModeChange.emit('list')
          }
        }
        ng-content select="[header-actions]"
        @if (newLabelKey) {
          p-button icon="pi pi-plus" [label]="newLabelKey | translate" (onClick): create.emit()
        }

    @if (showSearch) {
      input pInputText [placeholder]="searchPlaceholderKey | translate" [ngModel]="searchQuery"
        (ngModelChange): searchQueryChange.emit($event)
    }

    @if (loading) {
      div.index-shell__skeletons
        @for (_ of skeletonRowsArray; track $index) {
          p-skeleton [height]="skeletonHeight" styleClass="w-full"
        }
    } @else if (!hasItems) {
      p-message severity="info"
        [text]="(hasActiveFilters || searchQuery.length > 0 ? emptyFilteredKey : emptyKey) | translate"
    } @else {
      ng-content select="[index-content]"
    }
```

Sin cambios respecto a la implementación actual — solo el rename de clases CSS (`library-index-shell*` → `index-shell*`) y del selector/nombre de fichero.

## Interactions

- **`clearFilters`**: emitido al pulsar el botón de limpiar filtros; la página decide qué resetear.
- **`searchQueryChange`**: cada tecleo en el buscador.
- **`viewModeChange`**: al pulsar el toggle grid/lista.
- **`create`**: al pulsar el botón "nuevo" (solo si `newLabelKey` no está vacío).
- El slot `[index-content]` solo se renderiza cuando `!loading && hasItems` — **nota para `exercises-page`**: cuando hay un ejercicio seleccionado (`selectedExercise()` con valor), el panel de detalle se proyecta dentro de `[index-content]` igual que la lista/grid; para que el shell no oculte ese panel si la lista filtrada subyacente está vacía, `exercises-page` pasa `[hasItems]="filteredExercises().length > 0 || !!selectedExercise()"` — ver `specs/ui/exercises-page.spec.md`.

## Layout

Sin cambios: `.index-shell` flex row (panel de filtros 240px fijo + área principal flexible), panel de filtros sticky en escritorio.

## Responsive

Sin cambios: bajo 768px, `.index-shell` pasa a columna, el panel de filtros deja de ser sticky y se coloca arriba.

## Loading state

`p-skeleton` × `skeletonRows`, cada una con `skeletonHeight`.

## Empty states

`p-message severity="info"` con `emptyFilteredKey` si `hasActiveFilters || searchQuery`, si no `emptyKey`.

## CSS classes (component-scoped)

```css
.index-shell {
  display: flex;
  min-height: calc(100vh - var(--topnav-height, 56px));
}
.index-shell__filters {
  width: 240px;
  flex-shrink: 0;
  padding: 24px 20px;
  position: sticky;
  top: var(--topnav-height, 56px);
  align-self: flex-start;
  height: calc(100vh - var(--topnav-height, 56px));
  overflow-y: auto;
}
.index-shell__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}
.index-shell__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.index-shell__header-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.index-shell__title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--text-color);
  margin: 0;
}
.index-shell__subtitle {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
}
.index-shell__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.index-shell__search-input {
  width: 100%;
}
.index-shell__skeletons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.index-shell__clear-btn {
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
.index-shell__clear-btn.active {
  color: var(--primary-color);
  font-weight: 600;
}
.index-shell .filter-chips,
.index-shell .quality-chips,
.index-shell .tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.index-shell .filter-chip,
.index-shell .quality-chip,
.index-shell .tag-chip {
  min-height: 28px;
  padding: 0 10px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: var(--text-sm);
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.index-shell .filter-chip:hover:not(.filter-chip--active),
.index-shell .quality-chip:hover:not(.quality-chip--active),
.index-shell .tag-chip:hover:not(.tag-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.index-shell .filter-chip--active,
.index-shell .quality-chip--active,
.index-shell .tag-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
.index-shell .w-full {
  width: 100%;
}
@media (max-width: 767px) {
  .index-shell {
    flex-direction: column;
  }
  .index-shell__filters {
    width: 100%;
    position: static;
    height: auto;
    padding: 16px;
    border-bottom: 1px solid var(--surface-border);
  }
  .index-shell__main {
    padding: 16px;
  }
  .index-shell__header {
    flex-direction: column;
    gap: 12px;
  }
}
```

`encapsulation: ViewEncapsulation.None` — sin cambios; ya documentado como precedente conocido de fuga de estilos globales en sesiones anteriores (los selectores `.index-shell .filter-chip` etc. son deliberadamente globales para que los filtros proyectados por cada página los hereden).

## i18n keys

| Key | Spanish |
| --- | ------- |

Ninguna propia — todas las claves (`titleKey`, `subtitleKey`, etc.) llegan como inputs desde cada página consumidora.

## Consumers — required changes

**Las 11 páginas de `/library/*`** actualizan import/selector (`app-library-index-shell` → `app-index-shell`, `LibraryIndexShellComponent` → `IndexShellComponent`, tipo `LibraryIndexViewMode` → `IndexViewMode`). Rename mecánico, sin cambios de comportamiento ni de props usadas.

**`exercises-page` (nuevo consumidor)** — ver `specs/ui/exercises-page.spec.md` para el mapeo completo de props y el manejo de `hasItems` durante el panel de detalle.
