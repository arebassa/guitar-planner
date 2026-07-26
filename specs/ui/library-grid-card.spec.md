# LibraryGridCardComponent

## Metadata

- **Type**: component
- **Selector**: `app-library-grid-card`
- **File**: `frontend/src/app/infrastructure/shared/library-grid-card.component.ts`
- **Shared types file**: `frontend/src/app/infrastructure/shared/library-card.model.ts` — exports `CardAction` and `MetaChip`, also consumed by `app-library-row-card` (see `specs/ui/library-row-card.spec.md`)
- **Used by** (grid mode only — list mode is `app-library-row-card`): `library-chords-page`, `library-scales-page`, `library-scale-types-page`, `library-chord-progressions-page`, `library-strumming-patterns-page`, `library-books-page`, `library-fretboard-drills-page`, `library-sweep-drills-page`, `library-degrees-drills-page`, `library-spiderwalk-drills-page`, `library-checklist-templates-page` — 11 pages. `library-scale-types-page` is new to this component as of ADR-0060 (its grid mode previously used bespoke `.type-grid-card` markup, excluded from ADR-0059).

## Purpose

Componente reutilizable que encapsula por completo la "carcasa" de una tarjeta de grid en las páginas de biblioteca: contenedor (borde, altura fija, hover), tipografía fija de nombre/meta, y la fila de acciones (overlay en escritorio, footer en móvil, `stopPropagation`). Desde ADR-0060, **todo** el contenido visual llega como datos tipados — no queda ningún `<ng-content>`: ni el `[badges]`/`[actions]` que este componente tenía hasta ahora, ni el `metaLines: string[]` original. Cada página pasa `title`, `description`, `metaChips` y `actions`; el componente decide íntegramente cómo se ve cada uno. Esto cierra el mismo hueco que dejaba `app-library-row-card` sin resolver: mientras `[actions]` seguía siendo markup libre por página, nada impedía que una página olvidara `severity="secondary"` en un botón — exactamente el bug que apareció en el modo fila. Ver ADR-0059 (diseño original del grid) y ADR-0060 (retrofit al modelo tipado compartido).

## Types (shared with `app-library-row-card`)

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

`app-library-grid-card` does **not** have a `leadingImageUrl` input — no grid-mode consumer shows a leading visual today (only `library-books-page`'s row does); adding unused API surface here would contradict CLAUDE.md's "don't design for hypothetical future requirements" (see ADR-0060).

## Inputs / Outputs

```ts
title = input.required<string>()
description = input<string | null>(null) // NEW — single line under the name, e.g. checklist-templates' truncated description
metaChips = input<MetaChip[]>([]) // REPLACES metaLines: string[] AND the old [badges] ng-content
actions = input<CardAction[]>([]) // REPLACES the old [actions] ng-content
readonly cardClick = output<void>() // unchanged — toda la tarjeta es clicable → "Ver" (ADR-0059)
```

`metaChips` entries render as a `p-tag` when `severity` is set (matches what used to be projected `p-tag`/tag-pill content, e.g. chords' tags) or as plain muted text when omitted (matches what used to be plain-text badges, e.g. chords' difficulty stars). One array replaces both the line-based `metaLines` and the freeform `[badges]` slot — every former `metaLines` entry becomes one `MetaChip` with no `severity` (plain text), laid out via `flex-wrap` instead of forced line breaks.

## State (interno)

Ninguno — componente puramente presentacional, sin `signal`/`computed` propios.

## Template

```
div.library-grid-card
  (click): cardClick.emit()

  div.library-grid-card__content
    span.library-grid-card__name  {{ title() }}

    @if (description()) {
      span.library-grid-card__description  {{ description() }}
    }

    @if (metaChips().length > 0) {
      div.library-grid-card__meta
        @for (chip of metaChips(); track $index) {
          @if (chip.severity) {
            p-tag [value]="chip.label" [severity]="chip.severity"
          } @else {
            span.library-grid-card__meta-text  {{ chip.label }}
          }
        }
    }

  div.library-grid-card__actions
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

- **Click en cualquier parte de la tarjeta**: emite `cardClick`. La página consumidora navega a la vista de detalle (mismo destino que su acción "ver" en `actions`) — redundante a propósito, ver ADR-0059. `library-scale-types-page` navega a **editar** en vez de ver (no tiene página de detalle), mismo criterio que su fila (ADR-0060).
- **Click dentro de `.library-grid-card__actions`**: `$event.stopPropagation()` evita que también dispare `cardClick`.
- **Cada `action` en `actions()`** se renderiza como un `p-button` cuyo `severity` es siempre `action.severity ?? 'secondary'` — igual que en `app-library-row-card`, ninguna página vuelve a escribir un `<p-button>` a mano en la tarjeta.
- **`metaChips` con `severity`** se renderizan como `p-tag`; **sin `severity`**, como texto plano secundario — misma regla que en `app-library-row-card`.

## Layout

```
Desktop (≥ 768px) — acciones como overlay, sin reservar espacio:
┌─────────────────────────────────┐
│ Nombre                          │  ← .library-grid-card__name
│ descripción (si hay)            │  ← .library-grid-card__description
│ [chip] [chip] texto             │  ← .library-grid-card__meta
│ · · · · · · · · · · · · · · · · │  ← .library-grid-card__actions, position:absolute
└─────────────────────────────────┘    bottom:0, opacity:0 hasta :hover

En hover, la fila de acciones se dibuja ENCIMA del contenido (fondo sólido
var(--surface-card) + border-top), no lo empuja hacia abajo:
┌─────────────────────────────────┐
│ Nombre                          │
│ descripción (si hay)            │
│ ─────────────────────────────── │  ← border-top de .library-grid-card__actions
│  [👁] [✏️] [⧉] [🗑️]              │  ← overlay opaco, tapa el contenido que quede debajo
└─────────────────────────────────┘

Móvil (< 768px) — acciones siempre visibles, vuelven al flujo normal:
┌─────────────────────────────────┐
│ Nombre                          │
│ descripción (si hay)            │    .library-grid-card__content (flex: 1)
│ [chip] [chip] texto             │
│ ─────────────────────────────── │  ← border-top de .library-grid-card__actions
│  [👁] [✏️] [⧉] [🗑️]              │  ← position: static, opacity: 1 siempre
└─────────────────────────────────┘
```

La tarjeta tiene una **altura fija** (no `min-height`): `160px` en escritorio, `200px` en móvil (sin cambios respecto al diseño post-fix de ADR-0059 — el retrofit de ADR-0060 solo cambia de dónde viene el contenido, no la mecánica de layout). Como las acciones están ocultas hasta hover en escritorio, reservarles espacio en el flujo normal desperdiciaba ese hueco visualmente y hacía que tarjetas con más `metaChips` crecieran más que otras con menos, rompiendo la uniformidad que este componente existe para garantizar. Al ser las acciones un overlay `position: absolute`, no participan del flujo/alto del flex, así que `.library-grid-card__content` (`flex: 1; min-height: 0; overflow: hidden`) recibe siempre el 100% del alto fijo de la tarjeta. En móvil no hay `:hover`, así que las acciones vuelven a `position: static` (footer real, en flujo); la tarjeta crece a `200px` ahí para que quepan sin tapar contenido.

Contenido que no cabe en el alto fijo se recorta (`overflow: hidden` en `.library-grid-card__content`); en la práctica, con `160px`/`200px` esto no se ha producido ni con el caso más denso verificado (`library-checklist-templates-page`: nombre + descripción + tags).

La tarjeta en sí no define su propio ancho — vive dentro del contenedor de grid de cada página (`display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px;`). Ese contenedor de grid es una única regla CSS por página, no se extrae a un componente propio (ADR-0059).

## Responsive

| Elemento                           | Móvil (< 768px)                                                                   | Escritorio (≥ 768px)                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `.library-grid-card` (alto)        | `200px` fijo                                                                      | `160px` fijo                                                                                                      |
| `.library-grid-card__actions`      | Siempre visible (`opacity: 1`), `position: static` — footer real, en flujo normal | Oculto hasta `:hover` (`opacity: 0` → `1`), `position: absolute` — overlay sobre el contenido, no reserva espacio |
| `.library-grid-card` (borde hover) | Sin cambio — `:hover` no aplica de forma fiable en táctil                         | `border-color: var(--primary-color)` al pasar el ratón                                                            |

768px coincide con el breakpoint `md` de `DESIGN.md`. `metaChips` permanece visible en ambos breakpoints en el grid (a diferencia de `app-library-row-card`, que oculta `metaChips` en móvil) — el grid ya tiene menos densidad de información por tarjeta que una fila, así que no hace falta recortar más en pantallas pequeñas.

## Loading state

No aplica — componente puramente presentacional, cada página gestiona su propio esqueleto de carga antes de renderizar la lista de tarjetas.

## Empty states

No aplica — la ausencia de items es responsabilidad de cada página (mensaje vacío antes del grid), no del componente de tarjeta individual.

## CSS classes (component-scoped)

```css
.library-grid-card {
  display: flex;
  flex-direction: column;
  position: relative;
  height: 160px;
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.15s;
}

.library-grid-card:hover {
  border-color: var(--primary-color);
}

.library-grid-card__content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 16px 8px;
  overflow: hidden;
}

.library-grid-card__name {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--primary-color);
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-grid-card__description {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-grid-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.library-grid-card__meta-text {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}

.library-grid-card__actions {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 2px;
  padding: 8px 16px;
  background: var(--surface-card);
  border-top: 1px solid var(--surface-border);
  opacity: 0;
  transition: opacity 0.15s;
}

.library-grid-card:hover .library-grid-card__actions {
  opacity: 1;
}

@media (max-width: 767px) {
  .library-grid-card {
    height: 200px;
  }

  .library-grid-card__actions {
    position: static;
    flex-shrink: 0;
    opacity: 1;
  }
}
```

## i18n keys

| Key | Spanish |
| --- | ------- |

Ninguna — el componente no renderiza texto propio. `title()`, `description()`, cada `metaChips[].label` y cada `actions[].ariaLabel`/`.tooltip` llegan ya traducidos/formateados desde cada página.

## Consumers — required changes

Para cada una de las 11 páginas: sustituir `[metaLines]` y el contenido proyectado en `[badges]`/`[actions]` por `[description]`, `[metaChips]` y `[actions]` tipados. Eliminar el CSS local que hoy formatea ese contenido proyectado (`.chord-card__diff`, `.chord-tag`, `.template-card__desc`, `.template-tag`, etc.) — ya no hace falta, el componente lo posee todo.

| Página                                                    | `metaChips` (reemplaza `metaLines`/`[badges]`)                                                                                                       | `description`                                                                                                 | `actions`                                                                                                              | `cardClick` navega a                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `library-chords-page`                                     | `stars(chord.difficulty)` (sin severity, si existe) · cada `tag` de `chord.tags` (contrast)                                                          | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDetail(chord)`                                             |
| `library-strumming-patterns-page`                         | `pattern.timeSignature` (secondary) · `bars + ' ' + label` (sin severity) — antes era una sola `metaLines` combinada, ahora dos chips independientes | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `/library/strumming-patterns/:id`                               |
| `library-books-page`                                      | `bookMeta(book)` (sin severity, si autor/año) · `book.publisher` (sin severity, si existe)                                                           | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDetail(book)`                                              |
| `library-chord-progressions-page`                         | `prog.key` (sin severity, si existe) · `prog.chords.length + ' acordes'` (sin severity)                                                              | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `/library/chord-progressions/:id`                               |
| `library-degrees-drills-page`                             | nombre de escala (secondary) · modo de avance traducido (info) · `sequenceLength + label` (secondary)                                                | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDrill(drill)`                                              |
| `library-fretboard-drills-page`                           | `fretRangeLabel(drill)` (secondary) · modo de timer traducido (info)                                                                                 | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDrill(drill)`                                              |
| `library-sweep-drills-page`                               | `fretRangeLabel(drill)` (secondary) · modo de timer traducido (info) · `stringsLabel(drill)` (secondary)                                             | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDrill(drill)`                                              |
| `library-spiderwalk-drills-page`                          | `fretRangeLabel(drill)` (secondary) · `stepCountLabel(drill)` (secondary)                                                                            | —                                                                                                             | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewDrill(drill)`                                              |
| `library-checklist-templates-page`                        | `item_count` traducido (sin severity) · cada `tag` de `template.tags` (secondary)                                                                    | `stripHtml(template.description)` (si existe) — antes proyectado en `[badges]` como `<p>`, ahora input tipado | ver/editar/duplicar (secondary) · eliminar (danger)                                                                    | `viewTemplate(template)`                                        |
| `library-scales-page`                                     | `scale.scaleType.name` (secondary) · `fingerings.length + label` (sin severity)                                                                      | —                                                                                                             | ver/editar (secondary) · eliminar (danger) — **sin duplicar** (ADR-0059)                                               | `/library/scales/:id`                                           |
| `library-scale-types-page` **(nuevo en este componente)** | por cada intervalo en `intervalLabels(st.intervals)`: primero severity `contrast`, resto `secondary` · `notes_label` traducido (sin severity)        | —                                                                                                             | editar (secondary) · eliminar (danger, `disabled: st.scaleCount > 0`, `tooltip` si aplica) — **sin ver, sin duplicar** | `/library/scale-types/:id/edit` — **navega a editar, no a ver** |

`library-scale-types-page` sustituye por completo su `.type-grid-card` bespoke (nunca migrada en ADR-0059) por `app-library-grid-card`, con el mismo criterio de excepción que su fila (ADR-0060): sin acción "ver" ni "duplicar", `cardClick` navega a editar.
