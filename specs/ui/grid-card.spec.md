# GridCardComponent

Supersedes `specs/ui/library-grid-card.spec.md` (deleted as part of this spec — see ADR-0059, ADR-0060, ADR-0061).

## Metadata

- **Type**: component
- **Selector**: `app-grid-card`
- **File**: `frontend/src/app/infrastructure/shared/grid-card.component.ts` (renamed from `library-grid-card.component.ts`)
- **Shared types file**: `frontend/src/app/infrastructure/shared/card.model.ts` — exports `CardAction`, `MetaChip`, `TitleIcon`; also consumed by `app-row-card` (see `specs/ui/row-card.spec.md`)
- **Used by** (grid mode): `library-chords-page`, `library-scales-page`, `library-scale-types-page`, `library-chord-progressions-page`, `library-strumming-patterns-page`, `library-books-page`, `library-fretboard-drills-page`, `library-sweep-drills-page`, `library-degrees-drills-page`, `library-spiderwalk-drills-page`, `library-checklist-templates-page` — 11 pages. `library-scale-types-page` is new to this component (its grid mode previously used bespoke `.type-grid-card` markup, excluded from the original ADR-0059 rollout — same status this spec resolves for it as issue #440 would have). `exercises-page` is a new consumer, gaining a grid mode it never had (see `specs/ui/exercises-page.spec.md`).

## Purpose

Componente reutilizable de tarjeta en cuadrícula, ya no específico de `/library/*`. Owns el contenedor (borde, altura fija, hover), tipografía fija de nombre/meta, icono opcional junto al título, atenuado opcional, y la fila de acciones (overlay en escritorio, footer en móvil). Todo el contenido visual llega como datos tipados — sin `<ng-content>`. Ver ADR-0059 (diseño original, altura fija/overlay), ADR-0060 (modelo tipado, retrofit desde `metaLines`/`[badges]`/`[actions]`) y ADR-0061 (rename genérico, `titleIcon`/`dimmed`).

## Types (shared with `app-row-card`)

```ts
// frontend/src/app/infrastructure/shared/card.model.ts
export interface CardAction {
  icon: string
  ariaLabel: string
  onClick: () => void
  severity?: 'secondary' | 'danger'
  disabled?: boolean
  tooltip?: string | null
}

export interface MetaChip {
  label: string
  severity?: 'secondary' | 'info' | 'contrast'
}

export interface TitleIcon {
  icon: string
  color?: string
}
```

`app-grid-card` does **not** have a `leadingImageUrl` input — no grid-mode consumer (including `exercises-page`) shows a leading visual (see ADR-0060's YAGNI rationale, still valid).

## Inputs / Outputs

```ts
title = input.required<string>()
titleIcon = input<TitleIcon | null>(null) // NEW
description = input<string | null>(null)
metaChips = input<MetaChip[]>([])
actions = input<CardAction[]>([])
dimmed = input<boolean>(false) // NEW
readonly cardClick = output<void>() // genérico — la página decide (navegar, abrir panel inline, etc.)
```

`metaChips` replaces the old `metaLines: string[]` input and the old `[badges]` `<ng-content>` slot. `actions` replaces the old `[actions]` `<ng-content>` slot. Every former `metaLines` entry becomes one `MetaChip` with no `severity` (plain text), laid out via `flex-wrap` instead of forced line breaks.

## State (interno)

Ninguno.

## Template

```
div.grid-card [class.dimmed]="dimmed()"
  (click): cardClick.emit()

  div.grid-card__content
    div.grid-card__title-row
      span.grid-card__name  {{ title() }}
      @if (titleIcon(); as icon) {
        i.grid-card__title-icon [class]="icon.icon" [style.color]="icon.color ?? null"
      }

    @if (description()) {
      span.grid-card__description  {{ description() }}
    }

    @if (metaChips().length > 0) {
      div.grid-card__meta
        @for (chip of metaChips(); track $index) {
          @if (chip.severity) {
            p-tag [value]="chip.label" [severity]="chip.severity"
          } @else {
            span.grid-card__meta-text  {{ chip.label }}
          }
        }
    }

  div.grid-card__actions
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

## Interactions

- **Click en cualquier parte de la tarjeta**: emite `cardClick`. Genérico — no asume navegación (ver `specs/ui/row-card.spec.md`'s Interactions, mismo criterio). En `/library/*` navega a la vista de detalle (o a editar, en `library-scale-types-page`); en `exercises-page` abre el panel de detalle inline.
- **Click dentro de `.grid-card__actions`**: `$event.stopPropagation()`.
- **Cada `action`**: `p-button` con `severity` siempre `action.severity ?? 'secondary'`.
- **`metaChips`**: mismo criterio que `app-row-card` — con `severity` → `p-tag`; sin `severity` → texto plano.
- **`titleIcon`**: icono inline junto al nombre, igual que en `app-row-card`.
- **`dimmed`**: añade la clase `dimmed` (`opacity: 0.55`) a la tarjeta entera, incluido el overlay de acciones.

## Layout

Sin cambios respecto al diseño fijado por ADR-0059 (altura fija 160px desktop / 200px móvil, acciones como overlay `position: absolute` en escritorio con hover, footer estático en móvil) — ver `docs/adr/0059-library-grid-card.md` y `docs/adr/0060-library-card-typed-model.md` para el razonamiento completo. Dos añadidos:

```
┌─────────────────────────────────┐
│ Nombre ★                        │  ← ★ = titleIcon, si se pasa
│ descripción (si hay)            │
│ [chip] [chip] texto             │
│ · · · · · · · · · · · · · · · · │  ← overlay de acciones, oculto hasta :hover
└─────────────────────────────────┘

Con dimmed() = true: toda la tarjeta baja a opacity: 0.55, incluido el overlay.
```

`.grid-card__title-row` (`display: flex; align-items: center; gap: 6px`) envuelve nombre + icono, dentro de `.grid-card__content` en el lugar donde antes iba `.grid-card__name` directamente.

## Responsive

Igual que el diseño previo (ver `docs/adr/0059-library-grid-card.md`): altura 160px/200px, overlay/footer, `metaChips` visible en ambos breakpoints. `titleIcon`/`dimmed` sin comportamiento responsive propio.

## Loading state

No aplica.

## Empty states

No aplica.

## CSS classes (component-scoped)

```css
.grid-card {
  display: flex;
  flex-direction: column;
  position: relative;
  height: 160px;
  border: 1px solid var(--surface-border);
  border-radius: var(--radius, 6px);
  background: var(--surface-card);
  cursor: pointer;
  overflow: hidden;
  transition:
    border-color 0.15s,
    opacity 0.15s;
}

.grid-card:hover {
  border-color: var(--primary-color);
}

.grid-card.dimmed {
  opacity: 0.55;
}

.grid-card__content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 16px 8px;
  overflow: hidden;
}

.grid-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.grid-card__name {
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--primary-color);
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-card__title-icon {
  font-size: 13px;
  flex-shrink: 0;
}

.grid-card__description {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.grid-card__meta-text {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
}

.grid-card__actions {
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

.grid-card:hover .grid-card__actions {
  opacity: 1;
}

@media (max-width: 767px) {
  .grid-card {
    height: 200px;
  }

  .grid-card__actions {
    position: static;
    flex-shrink: 0;
    opacity: 1;
  }
}
```

## i18n keys

Ninguna.

## Consumers — required changes

**Las 10 páginas de `/library/*` que ya usan `app-library-grid-card`** (todas menos `library-scale-types-page`) actualizan el import/selector/tipos (rename mecánico, igual que `app-row-card`) **y además** migran de `[metaLines]`/`[badges]`/`[actions]` proyectado al nuevo `metaChips`/`actions` tipado — mapeo idéntico al ya definido para sus filas en `specs/ui/row-card.spec.md`'s Consumers table (mismos datos, misma página, los dos modos comparten la misma función `xMetaChips(item)`/`xActions(item)`).

**`library-scale-types-page`** sustituye su `.type-grid-card` bespoke por `app-grid-card`, mismo criterio que su fila: sin acción "ver" ni "duplicar", `cardClick` navega a editar.

**`exercises-page` (nuevo consumidor, modo grid nuevo)** — ver mapeo completo en `specs/ui/exercises-page.spec.md`.
