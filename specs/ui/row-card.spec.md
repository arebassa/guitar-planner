# RowCardComponent

Supersedes `specs/ui/library-row-card.spec.md` (deleted as part of this spec — see ADR-0061).

## Metadata

- **Type**: component
- **Selector**: `app-row-card`
- **File**: `frontend/src/app/infrastructure/shared/row-card.component.ts` (renamed from `library-row-card.component.ts`)
- **Shared types file**: `frontend/src/app/infrastructure/shared/card.model.ts` (renamed from `library-card.model.ts`) — exports `CardAction`, `MetaChip`, `TitleIcon`; also consumed by `app-grid-card` (see `specs/ui/grid-card.spec.md`)
- **Used by** (list mode): `library-chords-page`, `library-scales-page`, `library-scale-types-page`, `library-chord-progressions-page`, `library-strumming-patterns-page`, `library-books-page`, `library-fretboard-drills-page`, `library-sweep-drills-page`, `library-degrees-drills-page`, `library-spiderwalk-drills-page`, `library-checklist-templates-page`, and — new in this spec — `exercises-page` (see `specs/ui/exercises-page.spec.md`)

## Purpose

Componente reutilizable, ya no específico de `/library/*`, que encapsula por completo una fila de lista: contenedor (borde, padding, hover), tipografía fija de título/descripción/meta, chips de metadatos, icono opcional junto al título, atenuado opcional, y la fila de acciones — sin `<ng-content>` en ningún punto. Toda propiedad visual la decide el componente a partir de datos tipados. Ver ADR-0059/0060 (diseño original y modelo tipado) y ADR-0061 (por qué deja de ser específico de biblioteca, y por qué `titleIcon`/`dimmed` son genéricos en vez de `favorite`/`archived`).

## Types (shared with `app-grid-card`)

```ts
// frontend/src/app/infrastructure/shared/card.model.ts
export interface CardAction {
  icon: string // PrimeIcon class, e.g. 'pi pi-eye'
  ariaLabel: string // already-translated string
  onClick: () => void
  severity?: 'secondary' | 'danger' // default 'secondary' when omitted
  disabled?: boolean // default false
  tooltip?: string | null // pTooltip content; null/omitted = no tooltip
}

export interface MetaChip {
  label: string // already-translated/formatted string
  severity?: 'secondary' | 'info' | 'contrast' // present = colored p-tag; absent = plain muted text
}

export interface TitleIcon {
  icon: string // PrimeIcon class, e.g. 'pi pi-star-fill'
  color?: string // CSS color value, e.g. 'var(--warning-color)'; omitted = inherits text color
}
```

## Inputs / Outputs

```ts
title = input.required<string>()
titleIcon = input<TitleIcon | null>(null) // NEW — icon rendered inline after the title
description = input<string | null>(null)
metaChips = input<MetaChip[]>([])
actions = input<CardAction[]>([])
dimmed = input<boolean>(false) // NEW — opacity: 0.55 on the whole row
leadingImageUrl = input<string | null | undefined>(undefined) // undefined = no leading column; null = placeholder icon; string = <img src>
leadingPlaceholderIcon = input<string>('pi pi-image') // used only when leadingImageUrl() is bound (not undefined) and its value is null
readonly rowClick = output<void>() // toda la fila es clicable — genérico: la página decide qué hacer (navegar, abrir un panel inline, etc. — ver "Interactions")
```

`leadingImageUrl` is the only input where "not provided" and "provided as `null`" mean different things — see `specs/ui/library-row-card.spec.md`'s original rationale (unchanged, only the file moved).

## State (interno)

Ninguno — componente puramente presentacional, sin `signal`/`computed` propios.

## Template

```
div.row-card [class.dimmed]="dimmed()"
  (click): rowClick.emit()

  @if (leadingImageUrl() !== undefined) {
    @if (leadingImageUrl()) {
      img.row-card__leading [src]="leadingImageUrl()" [alt]="title()"
    } @else {
      div.row-card__leading-placeholder
        i [class]="leadingPlaceholderIcon()"
    }
  }

  div.row-card__content
    div.row-card__title-row
      span.row-card__title  {{ title() }}
      @if (titleIcon(); as icon) {
        i.row-card__title-icon [class]="icon.icon" [style.color]="icon.color ?? null"
      }

    @if (description()) {
      span.row-card__description  {{ description() }}
    }

    @if (metaChips().length > 0) {
      div.row-card__meta
        @for (chip of metaChips(); track $index) {
          @if (chip.severity) {
            p-tag [value]="chip.label" [severity]="chip.severity"
          } @else {
            span.row-card__meta-text  {{ chip.label }}
          }
        }
    }

  div.row-card__actions
    (click): $event.stopPropagation()
    @for (action of actions(); track $index) {
      p-button
        [text]="true"
        [severity]="action.severity ?? 'secondary'"
        [icon]="action.icon"
        [ariaLabel]="action.ariaLabel"
        [disabled]="action.disabled ?? false"
        [pTooltip]="action.tooltip ?? undefined"
        (onClick)="action.onClick()"
    }
```

`title`/`titleIcon` move into a new `.row-card__title-row` wrapper (`display: flex; align-items: center; gap: 6px`) instead of `title` alone directly in `.row-card__content`, so the icon sits inline right after the text regardless of how long the title is.

## Interactions

- **Click en cualquier parte de la fila**: emite `rowClick`. Qué hace la página con ese evento es enteramente suyo — no asume navegación: en las páginas de `/library/*` navega a una ruta (`router.navigate(...)`); en `exercises-page` sustituye la lista por un panel de detalle inline (`selectedExercise.set(ex)`), sin cambiar la URL (ver ADR-0061). El componente no sabe ni le importa cuál de las dos cosas ocurre.
- **Click dentro de `.row-card__actions`**: `$event.stopPropagation()` evita que también dispare `rowClick`.
- **Cada `action` en `actions()`** se renderiza como un `p-button` cuyo `severity` es siempre `action.severity ?? 'secondary'` — el componente decide el color, nunca la página.
- **`metaChips` con `severity`** se renderizan como `p-tag`; **sin `severity`**, como texto plano secundario.
- **`titleIcon`**: si se pasa, se renderiza como un `<i>` con la clase de icono indicada, color inline opcional. `null`/no enlazado: no se renderiza nada (sin espacio reservado).
- **`dimmed`**: si es `true`, añade la clase `dimmed` al contenedor raíz (`opacity: 0.55`). No afecta a la interactividad — la fila sigue siendo clicable y sus acciones siguen funcionando.

## Layout

Igual que `specs/ui/library-row-card.spec.md` (ahora eliminado) documentaba, con dos añadidos:

```
┌──────┬──────────────────────────────────┬─────────────────┐
│      │ Título ★                         │ [👁][✏️][⧉][🗑️] │  ← ★ = titleIcon, si se pasa
│ img/ │ descripción (si hay)             │                  │
│ icon │ [chip] [chip] texto  texto        │                  │
└──────┴──────────────────────────────────┴─────────────────┘
  ↑ leading (solo si leadingImageUrl() enlazado, p.ej. solo library-books-page)

Con dimmed() = true, toda la fila (incluidas las acciones) baja a opacity: 0.55.
```

Resto del layout (fila flex horizontal, `.row-card__content` con `flex: 1; min-width: 0`, `.row-card__actions` con `flex-shrink: 0`, `min-height: 56px`) sin cambios respecto al diseño anterior.

## Responsive

Sin cambios respecto al diseño anterior: `.row-card__meta` oculto bajo 768px, resto siempre visible. `titleIcon`/`dimmed` no tienen comportamiento responsive propio — se ven igual en ambos breakpoints.

## Loading state

No aplica.

## Empty states

No aplica.

## CSS classes (component-scoped)

```css
.row-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-card);
  cursor: pointer;
  transition:
    border-color 0.15s,
    opacity 0.15s;
}

.row-card:hover {
  border-color: var(--surface-hover);
}

.row-card.dimmed {
  opacity: 0.55;
}

.row-card__leading,
.row-card__leading-placeholder {
  width: 48px;
  height: 64px;
  flex-shrink: 0;
  border-radius: 4px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
}

.row-card__leading {
  object-fit: cover;
}

.row-card__leading-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-color-secondary);
  font-size: 1.2rem;
}

.row-card__content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.row-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.row-card__title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text-color);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-card__title-icon {
  font-size: 13px;
  flex-shrink: 0;
}

.row-card__description {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.row-card__meta-text {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}

.row-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .row-card__meta {
    display: none;
  }
}
```

## i18n keys

Ninguna — el componente no renderiza texto propio.

## Consumers — required changes

**Las 11 páginas de `/library/*` que ya usan `app-library-row-card`** actualizan su import de `../shared/library-row-card.component` a `../shared/row-card.component`, `LibraryRowCardComponent` → `RowCardComponent`, selector `app-library-row-card` → `app-row-card`, y el import de tipos de `../shared/library-card.model` a `../shared/card.model`. Sin cambios de comportamiento ni de props usadas — es un rename mecánico.

**`exercises-page` (nuevo consumidor)** — sustituye `app-exercise-list`/`ExerciseListComponent` en modo lista. Ver el mapeo completo (`title`/`titleIcon`/`metaChips`/`actions`/`dimmed`/`rowClick`) en `specs/ui/exercises-page.spec.md`. `ExerciseListComponent` (`frontend/src/app/infrastructure/exercises/exercise-list.component.ts`) queda eliminado — su única responsabilidad pasa a `app-row-card` más las funciones `exerciseMetaChips`/`exerciseActions` en `ExercisesPageComponent`.
