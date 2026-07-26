# LibraryRowCardComponent

## Metadata

- **Type**: component
- **Selector**: `app-library-row-card`
- **File**: `frontend/src/app/infrastructure/shared/library-row-card.component.ts`
- **Shared types file**: `frontend/src/app/infrastructure/shared/library-card.model.ts` — exports `CardAction` and `MetaChip`, also consumed by `app-library-grid-card` (see `specs/ui/library-grid-card.spec.md`)
- **Used by** (list mode only — grid mode is `app-library-grid-card`): `library-chords-page`, `library-scales-page`, `library-scale-types-page`, `library-chord-progressions-page`, `library-strumming-patterns-page`, `library-books-page`, `library-fretboard-drills-page`, `library-sweep-drills-page`, `library-degrees-drills-page`, `library-spiderwalk-drills-page`, `library-checklist-templates-page`

## Purpose

Componente reutilizable que encapsula por completo una fila de lista en las páginas de biblioteca: contenedor (borde, padding, hover), tipografía fija de título/descripción/meta, chips de metadatos, y la fila de acciones — sin `<ng-content>` en ningún punto. Toda propiedad visual (tipografía, tamaño, color) la decide el componente a partir de datos tipados, nunca markup libre por página, para que sea estructuralmente imposible que una página repita el bug que motivó esta unificación: `library-strumming-patterns-page` y `library-chord-progressions-page` tenían botones de acción sin `severity="secondary"`, así que sus iconos salían en color primario cian en vez del gris que usa el resto. Ver ADR-0060 (y ADR-0059 para el precedente del modo grid).

## Types (shared with `app-library-grid-card`)

```ts
// frontend/src/app/infrastructure/shared/library-card.model.ts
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
```

## Inputs / Outputs

```ts
title = input.required<string>()
description = input<string | null>(null)
metaChips = input<MetaChip[]>([])
actions = input<CardAction[]>([])
leadingImageUrl = input<string | null | undefined>(undefined) // undefined = no leading column; null = placeholder icon; string = <img src>
leadingPlaceholderIcon = input<string>('pi pi-image') // used only when leadingImageUrl() is bound (not undefined) and its value is null
readonly rowClick = output<void>() // toda la fila es clicable → misma acción que el botón de navegación principal (ADR-0059/0060)
```

`leadingImageUrl` is the only input where "not provided" and "provided as `null`" mean different things: a page that never binds it (e.g. every drill page) renders no leading column at all — the row starts directly with the content block. A page that binds it (only `library-books-page`) always reserves the leading column, showing either the `<img>` or the placeholder depending on the per-item value.

## State (interno)

Ninguno — componente puramente presentacional, sin `signal`/`computed` propios.

## Template

```
div.library-row-card
  (click): rowClick.emit()

  @if (leadingImageUrl() !== undefined) {
    @if (leadingImageUrl()) {
      img.library-row-card__leading [src]="leadingImageUrl()" [alt]="title()"
    } @else {
      div.library-row-card__leading-placeholder
        i [class]="leadingPlaceholderIcon()"
    }
  }

  div.library-row-card__content
    span.library-row-card__title  {{ title() }}

    @if (description()) {
      span.library-row-card__description  {{ description() }}
    }

    @if (metaChips().length > 0) {
      div.library-row-card__meta
        @for (chip of metaChips(); track $index) {
          @if (chip.severity) {
            p-tag [value]="chip.label" [severity]="chip.severity"
          } @else {
            span.library-row-card__meta-text  {{ chip.label }}
          }
        }
    }

  div.library-row-card__actions
    (click): $event.stopPropagation()
    @for (action of actions(); track $index) {
      p-button
        [text]="true"
        [severity]="action.severity ?? 'secondary'"
        [icon]="action.icon"
        [ariaLabel]="action.ariaLabel"
        [disabled]="action.disabled ?? false"
        [pTooltip]="action.tooltip ?? null"
        (onClick)="action.onClick()"
    }
```

## Interactions

- **Click en cualquier parte de la fila**: emite `rowClick`. Cada página consumidora navega a su destino principal — "ver" en 9 de las 11 páginas, "editar" en `library-scale-types-page` (no tiene página de detalle).
- **Click dentro de `.library-row-card__actions`**: `$event.stopPropagation()` evita que también dispare `rowClick` — aplicado una sola vez sobre el contenedor de acciones.
- **Cada `action` en `actions()`** se renderiza como un `p-button` cuyo `severity` es siempre `action.severity ?? 'secondary'` — el componente decide el color, nunca la página. Esto es lo que hace estructuralmente imposible el bug original: no queda ningún `<p-button>` escrito a mano en las páginas consumidoras.
- **`disabled`/`tooltip` por acción**: soporta el caso de `library-scale-types-page`, donde "eliminar" se deshabilita y muestra un tooltip explicativo cuando el tipo de escala tiene escalas asociadas (`st.scaleCount > 0`).
- **`metaChips` con `severity`** se renderizan como `p-tag` (color heredado de PrimeNG según el severity, igual que hoy); **sin `severity`** se renderizan como texto plano secundario — esta distinción reproduce exactamente lo que cada página ya hacía a mano (p.ej. `root`/`quality` de un acorde eran `p-tag`, las estrellas de dificultad eran texto plano).

## Layout

```
┌──────┬──────────────────────────────────┬─────────────────┐
│      │ Título                           │ [👁][✏️][⧉][🗑️] │
│ img/ │ descripción (si hay)             │                  │
│ icon │ [chip] [chip] texto  texto        │                  │
└──────┴──────────────────────────────────┴─────────────────┘
  ↑ .library-row-card__leading(-placeholder)   ↑ .library-row-card__actions
  solo si leadingImageUrl() está enlazado       (flex-shrink: 0, siempre visible)
        (p.ej. solo library-books-page)

Sin leading (la mayoría de páginas):
┌────────────────────────────────────┬─────────────────┐
│ Título                              │ [👁][✏️][⧉][🗑️] │
│ [chip] [chip] texto  texto          │                  │
└────────────────────────────────────┴─────────────────┘
```

Fila flex horizontal, `align-items: center`. `.library-row-card__content` (`flex: 1; min-width: 0`) apila título → descripción → meta verticalmente. `.library-row-card__actions` no participa del flex-grow (`flex-shrink: 0`), siempre a la derecha, siempre visible — a diferencia del grid, el modo fila no oculta acciones hasta hover (ya era así en la mayoría de páginas antes de esta unificación, y la fila es un contexto más denso/funcional donde ocultar acciones no aporta).

La fila tiene `min-height: 56px` (no `height` fija): con solo título, la fila mide 56px; si hay `description` y/o varios `metaChips`, crece para mostrarlos completos, sin recortar. A diferencia del grid (ADR-0059, altura fija porque desajustes de altura entre columnas de una cuadrícula sí se perciben como caos), una lista vertical con filas de altura ligeramente distinta no produce ese mismo efecto — y aquí lo que rompía la coherencia visual era el color, no el alto.

El contenedor de lista (`.xxx-list { display: flex; flex-direction: column; gap: 8px; }`) sigue siendo una regla CSS de cada página, no se extrae (mismo criterio que el contenedor de grid en ADR-0059).

## Responsive

| Elemento                                   | Móvil (< 768px)                                           | Escritorio (≥ 768px)                                   |
| ------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------ |
| `.library-row-card__meta`                  | Oculto (`display: none`)                                  | Visible                                                |
| `.library-row-card__title`                 | Visible                                                   | Visible                                                |
| `.library-row-card__description`           | Visible                                                   | Visible                                                |
| `.library-row-card__leading(-placeholder)` | Visible (si `leadingImageUrl()` enlazado)                 | Visible                                                |
| `.library-row-card__actions`               | Siempre visible                                           | Siempre visible                                        |
| `.library-row-card` (borde hover)          | Sin cambio — `:hover` no aplica de forma fiable en táctil | `border-color: var(--surface-hover)` al pasar el ratón |

768px coincide con el breakpoint `md` de `DESIGN.md`. Ocultar `metaChips` en móvil generaliza una regla que ya existía suelta en varias páginas (`degrees-drills`, `fretboard-drills`, `spiderwalk-drills`, `sweep-drills` ocultaban su `__tags`; `chords`, `checklist-templates`, `scales` no lo hacían) — ahora es universal.

## Loading state

No aplica — componente puramente presentacional, cada página gestiona su propio esqueleto de carga antes de renderizar la lista de filas.

## Empty states

No aplica — la ausencia de items es responsabilidad de cada página (mensaje vacío antes de la lista), no del componente de fila individual.

## CSS classes (component-scoped)

```css
.library-row-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 12px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-card);
  cursor: pointer;
  transition: border-color 0.15s;
}

.library-row-card:hover {
  border-color: var(--surface-hover);
}

.library-row-card__leading,
.library-row-card__leading-placeholder {
  width: 48px;
  height: 64px;
  flex-shrink: 0;
  border-radius: 4px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
}

.library-row-card__leading {
  object-fit: cover;
}

.library-row-card__leading-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-color-secondary);
  font-size: 1.2rem;
}

.library-row-card__content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.library-row-card__title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text-color);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-row-card__description {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-row-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.library-row-card__meta-text {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}

.library-row-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .library-row-card__meta {
    display: none;
  }
}
```

`.library-row-card__title` no reutiliza el estilo `text-lg`/`primary-color` de `.library-grid-card__name` — mantiene el tratamiento (`text-base`, peso 600, `var(--text-color)`) que ya usaban `degrees-drills`/`fretboard-drills`/`sweep-drills`/`spiderwalk-drills` antes de esta unificación, elegido como base porque era el patrón ya mayoritario. Grid y fila comparten modelo de datos, no tipografía idéntica entre sí — cada uno es internamente uniforme.

## i18n keys

| Key | Spanish |
| --- | ------- |

Ninguna — el componente no renderiza texto propio; `title()`, `description()`, cada `metaChips[].label` y cada `actions[].ariaLabel`/`.tooltip` llegan ya traducidos/formateados desde cada página.

## Consumers — required changes

Para cada una de las 11 páginas: sustituir su propio `div.xxx-row`/`.xxx-card` de modo lista por `<app-library-row-card [title]="..." [description]="..." [metaChips]="..." [actions]="..." (rowClick)="...">`, eliminando su CSS local de fila (`.xxx-row`, `.xxx-row__*`, `.xxx-card`, `.xxx-card__*`) y cualquier `(click)="$event.stopPropagation()"` manual en el contenedor de acciones.

| Página                             | `title`                                                                                                                           | `description`                                 | `metaChips` (en orden)                                                                                                                                                                   | `actions` (en orden)                                                                                                                                                                                          | `rowClick` navega a               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `library-chords-page`              | `chord.name`                                                                                                                      | —                                             | `chord.root` (secondary, si existe) · `chord.quality` (secondary, si existe y ≠ `'major'`) · `stars(chord.difficulty)` (sin severity, si existe) · cada `tag` de `chord.tags` (contrast) | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDetail(chord)`               |
| `library-strumming-patterns-page`  | `pattern.name`                                                                                                                    | —                                             | `pattern.timeSignature` (secondary) · subdivisión traducida (sin severity) · `bars + ' ' + label` (sin severity)                                                                         | ver/editar/duplicar (secondary) · eliminar (danger) — **corrige el bug reportado: hoy carecen de `severity="secondary"`**                                                                                     | `/library/strumming-patterns/:id` |
| `library-books-page`               | `book.title`                                                                                                                      | —                                             | `bookMeta(book)` (autor/año, sin severity, si existe) · `book.publisher` (sin severity, si existe) · cada nombre de `bookCategoryNames(book)` (secondary)                                | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDetail(book)`                |
|                                    | `leadingImageUrl`: `book.coverUrl ?? null` · `leadingPlaceholderIcon`: `'pi pi-book'` (única página que enlaza `leadingImageUrl`) |                                               |                                                                                                                                                                                          |                                                                                                                                                                                                               |                                   |
| `library-chord-progressions-page`  | `prog.name`                                                                                                                       | —                                             | `chordNameById(ref.chordId)` por cada `ref` de `prog.chords` (secondary) · `prog.key` (sin severity, si existe)                                                                          | ver/editar/duplicar (secondary) · eliminar (danger) — **corrige el bug reportado: "editar" hoy carece de `severity="secondary"`**                                                                             | `/library/chord-progressions/:id` |
| `library-degrees-drills-page`      | `drill.name`                                                                                                                      | —                                             | nombre de escala (secondary) · modo de avance traducido (info) · `sequenceLength + label` (secondary) · `selectedDegrees.length + label` (secondary)                                     | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDrill(drill)`                |
| `library-fretboard-drills-page`    | `drill.name`                                                                                                                      | —                                             | `fretRangeLabel(drill)` (secondary) · modo de timer traducido (info) · `stringsLabel(drill)` (secondary) · `noteCount + label` (secondary, si `noteCount !== null`)                      | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDrill(drill)`                |
| `library-sweep-drills-page`        | `drill.name`                                                                                                                      | —                                             | `fretRangeLabel(drill)` (secondary) · modo de timer traducido (info) · `stringsLabel(drill)` (secondary) · `noteCountLabel(drill)` (secondary)                                           | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDrill(drill)`                |
| `library-spiderwalk-drills-page`   | `drill.name`                                                                                                                      | —                                             | `fretRangeLabel(drill)` (secondary) · `stringCountLabel(drill)` (secondary) · `stepCountLabel(drill)` (secondary)                                                                        | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewDrill(drill)`                |
| `library-checklist-templates-page` | `template.name`                                                                                                                   | `stripHtml(template.description)` (si existe) | `item_count` traducido (sin severity) · cada `tag` de `template.tags` (secondary)                                                                                                        | ver/editar/duplicar (secondary) · eliminar (danger)                                                                                                                                                           | `viewTemplate(template)`          |
| `library-scales-page`              | `scale.name`                                                                                                                      | —                                             | `scale.root` (secondary) · `scale.scaleType.name` (secondary) · `fingerings.length + label` (sin severity)                                                                               | ver/editar (secondary) · eliminar (danger) — **sin duplicar** (restricción de unicidad backend, ADR-0059)                                                                                                     | `/library/scales/:id`             |
| `library-scale-types-page`         | `st.name`                                                                                                                         | —                                             | por cada intervalo en `intervalLabels(st.intervals)`: primero (`label === '1'`) severity `contrast`, resto severity `secondary` · `scale_count` traducido (sin severity)                 | editar (secondary) · eliminar (danger, `disabled: st.scaleCount > 0`, `tooltip: st.scaleCount > 0 ? delete_blocked translation : null`) — **sin ver, sin duplicar** (sin página de detalle; unicidad de tipo) | `/library/scale-types/:id/edit`   |

`library-scale-types-page` es la única de las 11 cuyo `rowClick` navega a **editar** en vez de **ver**, y la única cuyo conjunto de acciones no incluye ver/duplicar — refleja que no tiene página de detalle propia, mismo criterio de excepción de dominio que `library-scales-page` ya tenía para "duplicar" (ADR-0059).
