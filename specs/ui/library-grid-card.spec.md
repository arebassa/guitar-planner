# LibraryGridCardComponent

## Metadata

- **Type**: component
- **Selector**: `app-library-grid-card`
- **File**: `frontend/src/app/infrastructure/shared/library-grid-card.component.ts`
- **Used by**: `library-chords-page`, `library-scales-page`, `library-chord-progressions-page`, `library-strumming-patterns-page`, `library-books-page`, `library-fretboard-drills-page`, `library-sweep-drills-page`, `library-degrees-drills-page`, `library-spiderwalk-drills-page`, `library-checklist-templates-page` — the grid-mode card in each page's card grid

## Purpose

Componente reutilizable que encapsula por completo la "carcasa" de una tarjeta de grid en las páginas de biblioteca: contenedor (borde, padding, hover), tipografía fija de nombre y meta, y la fila de acciones (visibilidad hover/móvil, separador, `stopPropagation`) — eliminando la deriva de copiar-pegar que hoy produce comportamientos distintos entre páginas con CSS casi idéntico. Nombre y líneas de meta son inputs tipados (no contenido proyectado) porque el encapsulamiento de Angular no garantiza que el CSS del componente hijo alcance contenido proyectado desde el padre; badges/tags/descripciones siguen proyectándose libres porque varían en estructura, no solo en texto. Ver ADR-0059.

## Inputs / Outputs

```ts
title = input.required<string>()
metaLines = input<string[]>([])       // una línea por entrada, en orden
readonly cardClick = output<void>()   // toda la tarjeta es clicable → "Ver" (ADR-0059)
```

`[badges]` proyectado va dentro de un wrapper interno `.library-grid-card__content` (junto a nombre y meta) que ocupa todo el alto disponible de la tarjeta salvo el hueco fijo de acciones — ver "Layout".

Sin más outputs — las acciones individuales se proyectan como botones ya cableados a su propio `(onClick)` por cada página; el componente no necesita saber qué hace cada una, solo evita que su click también dispare `cardClick`.

## State (interno)

Ninguno — componente puramente presentacional, sin `signal`/`computed` propios.

## Template

```
div.library-grid-card
  (click): cardClick.emit()

  div.library-grid-card__content
    span.library-grid-card__name  {{ title() }}

    @for (line of metaLines(); track $index)
      span.library-grid-card__meta  {{ line }}

    ng-content select="[badges]"

  div.library-grid-card__actions
    (click): $event.stopPropagation()
    ng-content select="[actions]"
```

## Interactions

- **Click en cualquier parte de la tarjeta**: emite `cardClick`. La página consumidora navega a la vista de detalle (mismo destino que su propio botón "Ver" proyectado en `[actions]`) — redundante a propósito, ver ADR-0059.
- **Click dentro de `.library-grid-card__actions`**: `$event.stopPropagation()` evita que también dispare `cardClick` — el componente lo aplica una sola vez sobre todo el contenedor de acciones, así ninguna página necesita repetir `(click)="$event.stopPropagation()"` en cada botón individual como hacían algunas hoy.
- Las acciones mismas (`p-button` con `[text]="true"`, `severity="secondary"`, icono, `(onClick)`) las define cada página dentro de `[actions]`; el componente no impone qué botones hay, solo dónde y cómo se muestran. Ver "Consumers" para el conjunto estándar de 4 acciones.

## Layout

```
Desktop (≥ 768px) — acciones como overlay, sin reservar espacio:
┌─────────────────────────────────┐
│ Nombre                          │  ← .library-grid-card__name
│ meta línea 1                    │  ← .library-grid-card__meta (0+)
│ meta línea 2                    │    .library-grid-card__content
│ [badges/tags proyectados]       │  ← ng-content select="[badges]"
│ · · · · · · · · · · · · · · · · │  ← .library-grid-card__actions, position:absolute
└─────────────────────────────────┘    bottom:0, opacity:0 hasta :hover

En hover, la fila de acciones se dibuja ENCIMA del contenido (fondo sólido
var(--surface-card) + border-top), no lo empuja hacia abajo:
┌─────────────────────────────────┐
│ Nombre                          │
│ meta línea 1                    │
│ ─────────────────────────────── │  ← border-top de .library-grid-card__actions
│  [👁] [✏️] [⧉] [🗑️]              │  ← overlay opaco, tapa el contenido que quede debajo
└─────────────────────────────────┘

Móvil (< 768px) — acciones siempre visibles, vuelven al flujo normal:
┌─────────────────────────────────┐
│ Nombre                          │
│ meta línea 1                    │    .library-grid-card__content (flex: 1)
│ [badges/tags proyectados]       │
│ ─────────────────────────────── │  ← border-top de .library-grid-card__actions
│  [👁] [✏️] [⧉] [🗑️]              │  ← position: static, opacity: 1 siempre
└─────────────────────────────────┘
```

La tarjeta tiene una **altura fija** (no `min-height`): `160px` en escritorio, `200px` en móvil. Esto es intencional y es la razón de ser del overlay: como las acciones están ocultas hasta hover en escritorio, reservarles espacio en el flujo normal (diseño anterior, `margin-top: auto`) desperdiciaba ese hueco visualmente cuando no había hover, Y hacía que tarjetas con más contenido proyectado (`[badges]`) crecieran más que otras con menos — la tarjeta de "Acordes" (estrellas de dificultad + tags) se veía más alta que la de "Patrones de rasgueo" (1 sola línea de meta), rompiendo la uniformidad que este componente existe para garantizar. Al convertir las acciones en un overlay `position: absolute` en escritorio, dejan de participar en el flujo/alto del flex, así que `.library-grid-card__content` (`flex: 1; min-height: 0; overflow: hidden`) recibe siempre el 100% del alto fijo de la tarjeta para repartir entre nombre/meta/badges — mismo alto en todas las páginas, independientemente de cuánto contenido proyecten. En móvil no hay `:hover`, así que las acciones vuelven a `position: static` (footer real, en flujo) — para que quepan sin tapar contenido permanentemente, la tarjeta crece a `200px` ahí.

Contenido que no cabe en el alto fijo se recorta (`overflow: hidden` en `.library-grid-card__content`); en la práctica, con `160px`/`200px` esto no ha llegado a producirse ni con el caso más denso verificado (`library-checklist-templates-page`: nombre + meta + descripción de 2 líneas + tags).

La tarjeta en sí no define su propio ancho — vive dentro del contenedor de grid de cada página (`display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px;`, valor unificado a 220px — antes variaba 200–220px entre páginas). Ese contenedor de grid es una única regla CSS por página, no se extrae a un componente propio (ver ADR-0059: el umbral para compartir es tener lógica/comportamiento real, no solo una regla de layout).

## Responsive

| Elemento                           | Móvil (< 768px)                                                                   | Escritorio (≥ 768px)                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `.library-grid-card` (alto)        | `200px` fijo                                                                      | `160px` fijo                                                                                                      |
| `.library-grid-card__actions`      | Siempre visible (`opacity: 1`), `position: static` — footer real, en flujo normal | Oculto hasta `:hover` (`opacity: 0` → `1`), `position: absolute` — overlay sobre el contenido, no reserva espacio |
| `.library-grid-card` (borde hover) | Sin cambio — `:hover` no aplica de forma fiable en táctil                         | `border-color: var(--primary-color)` al pasar el ratón                                                            |

768px coincide con el breakpoint `md` de la estrategia responsive de `DESIGN.md`. La tarjeta es más alta en móvil (200px vs 160px) porque ahí las acciones vuelven al flujo normal como footer — necesitan su propio espacio reservado, a diferencia del overlay de escritorio.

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

.library-grid-card__meta {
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

`.library-grid-card__actions` es un overlay `position: absolute` con fondo sólido (`var(--surface-card)`) en escritorio — no reserva alto propio en el flujo, así `.library-grid-card__content` recibe el 100% del alto fijo de la tarjeta y todas las páginas quedan visualmente uniformes sin importar cuánto proyecten en `[badges]`. En móvil vuelve a `position: static` (footer real) porque no hay `:hover` que lo revele bajo demanda.

## i18n keys

| Key | Spanish |
| --- | ------- |

Ninguna — el componente no renderiza texto propio, solo `title()`/`metaLines()` (ya strings resueltos por cada página) y contenido proyectado que cada página traduce por su cuenta.

## Consumers — required changes

Para cada una de las 10 páginas listadas en "Used by": sustituir su propio `div.xxx-grid-card` (o `.chord-card`/`.book-grid-card`/`.template-card`) por `<app-library-grid-card [title]="item.name" [metaLines]="[...]" (cardClick)="viewItem(item)">`, proyectando:

- `[badges]`: lo que cada página ya muestre aparte de nombre/meta — estrellas de dificultad (`chords`), tags (`chords`, `checklist-templates`), descripción recortada (`checklist-templates`), badge de nº de items (`checklist-templates`). Páginas sin nada de esto omiten el slot.
- `[actions]`: los 4 `p-button` estándar (ver/editar/duplicar/eliminar, mismo orden/iconos en las 10 páginas) — **excepto `library-scales-page`, que omite "duplicar"** (restricción de unicidad `root`+`scaleTypeId` en el backend, ver ADR-0059). `library-chords-page` es la única página cuya tarjeta de grid carece hoy de botón "Ver" explícito (confía solo en el click de la tarjeta) — lo añade por primera vez; el resto de páginas, incluida `library-books-page`, ya lo tienen.

Eliminar de cada página: su propio `.xxx-grid-card`/`.xxx-grid-card__name`/`.xxx-grid-card__meta`/`.xxx-grid-card__actions` CSS local (sustituido por el componente), y cualquier `(click)="$event.stopPropagation()"` que pusieran manualmente en botones individuales (el componente lo aplica una vez sobre todo el contenedor de acciones).

`library-chords-page` y `library-books-page` pierden su `(click)="viewDetail(chord)"` en el `<div class="chord-card">`/`<div class="book-grid-card">` original — ahora vive en `(cardClick)` del componente compartido, mismo destino de navegación. Las 8 páginas restantes ganan este comportamiento por primera vez (antes solo el botón "Ver" navegaba).

El modo **lista** (no grid) de cada página queda fuera de este cambio — sigue con su propio markup de fila, sin tocar (ver ADR-0059, alcance limitado al modo grid, que es el que motivó la petición original).
