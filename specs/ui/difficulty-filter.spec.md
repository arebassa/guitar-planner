# DifficultyFilterComponent

## Metadata

- **Type**: component
- **Selector**: `app-difficulty-filter`
- **File**: `frontend/src/app/infrastructure/shared/difficulty-filter.component.ts`
- **Used by**: `exercises-page` (left filter panel), `library-chords-page` (left filter panel), `exercise-picker-dialog` (`<aside class="picker-filters">`)

## Purpose

Componente reutilizable que encapsula el filtro por Difficulty (escala 1–5, ver `CONTEXT.md`): una fila de chips de estrellas, uno por valor, multi-select. Puramente presentacional — no tiene estado propio ni label propio; cada página consumidora renderiza su propio título de sección (`app-filter-section-header`, `span.filter-section-title`, `h4.filter-label`, etc.) por encima del componente. Extraído del diseño ya en producción en `exercises-page.component.ts` (chips de estrellas, no checkboxes) para eliminar las tres implementaciones divergentes que existían: chips de estrellas en `exercises-page`, checkbox + estrellas en `library-chords-page`, chips numéricos `1..5` en `exercise-picker-dialog`.

Difficulty es un Value Object genérico 1–5 aplicable a cualquier entidad que lo declare (Exercise, Variation, Chord) — no un concepto exclusivo de Exercise. Ver `CONTEXT.md`.

## Domain constant

Nuevo archivo `frontend/src/app/domain/difficulty.ts` (sigue el patrón de ADR-0014 para tipos estructurales — punto único de verdad para la escala, en vez de que cada consumidor la hardcodee por su cuenta):

```ts
export const DIFFICULTY_VALUES = [1, 2, 3, 4, 5] as const
export type Difficulty = (typeof DIFFICULTY_VALUES)[number]
```

## Inputs / Outputs

```ts
selectedDifficulties = input.required<Set<number>>()
difficultyToggled = output<number>()
```

## State (interno)

Ninguno — componente puramente presentacional. Todo el estado vive en el padre.

## Template

```
div.difficulty-filter
  @for d of DIFFICULTY_VALUES; track d
    button.filter-chip type="button"
      [class.filter-chip--active]: selectedDifficulties().has(d)
      [attr.aria-pressed]: selectedDifficulties().has(d)
      [attr.aria-label]: d + ' estrellas'
      (click): difficultyToggled.emit(d)
      → '★'.repeat(d)
```

## Interactions

- **(click) en un chip**: emite directamente `difficultyToggled.emit(d)`. El componente no mantiene ni muta ninguna selección — toda la lógica de toggle vive en el padre.
- **Responsabilidad del padre** (idéntica en las 3 páginas consumidoras):
  ```ts
  onDifficultyToggle(d: number): void {
    const next = new Set(this.selectedDifficulties())
    next.has(d) ? next.delete(d) : next.add(d)
    this.selectedDifficulties.set(next)
  }
  ```

## Layout

El componente no tiene padding ni margen propio — el padre define el espaciado exterior (misma convención que `app-date-range-weekday-filter`).

`.difficulty-filter`: fila con wrap, `gap: 4px`. Sin ancho fijo — se ajusta al contenedor padre (240px en `exercises-page`, 240px en `library-chords-page`, 200px en `exercise-picker-dialog`; el wrap por flex ya cubre los tres casos sin reglas adicionales).

```
┌───────────────────────────┐
│ [★] [★★] [★★★] [★★★★] [★★★★★] │
└───────────────────────────┘
```

## Responsive

No aplica — `flex-wrap` en `.difficulty-filter` ya maneja contenedores estrechos (incluido el panel de 200px del picker dialog) sin necesidad de reglas por breakpoint, a diferencia de `date-range-weekday-filter`.

## CSS classes (component-scoped)

Calcado 1:1 del código real actual en `exercises-page.component.ts` (el diseño que se decidió preservar):

```css
.difficulty-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.filter-chip {
  height: 28px;
  padding: 0 8px;
  min-width: 32px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.filter-chip:hover:not(.filter-chip--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.filter-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
}
```

## i18n keys

El componente no renderiza texto traducido propio — solo los glifos `★` y un `aria-label` en texto plano (`d + ' estrellas'`, sin pasar por el pipe `translate`; app de locale único, sin otro precedente de i18n para strings solo-AT en este codebase).

El label de sección ("Dificultad") lo renderiza cada página consumidora por encima del componente, usando una única clave compartida que sustituye a las tres claves duplicadas existentes:

| Key                 | Spanish    | Reemplaza a                                                                                                                           |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `filter.difficulty` | Dificultad | `exercise.filter.difficulty`, `library.chord.filter.difficulty`, `exercise_picker.filter.difficulty` (eliminar las tres de `es.json`) |

## Consumers — required changes

- **`exercises-page.component.ts`**: sustituir el bloque `div.filter-chips` inlineado (líneas ~271–282) por `<app-difficulty-filter [selectedDifficulties]="selectedDifficulties()" (difficultyToggled)="onDifficultyToggle($event)" />`. `difficultySectionLabel` computed sigue usando la nueva clave `filter.difficulty` en vez de `exercise.filter.difficulty`. Eliminar el array local `difficultyValues`; importar `DIFFICULTY_VALUES` de `domain/difficulty.ts` donde aún se necesite (p.ej. en el filtro de `filteredExercises`).
- **`library-chords-page.component.ts`**: sustituir el bloque `p-checkbox` + `stars(d)` (líneas ~493–509) por `<app-difficulty-filter [selectedDifficulties]="selectedDifficulties()" (difficultyToggled)="toggleDifficulty($event)" />`. La visualización de difficulty en las tarjetas de chord (`stars(chord.difficulty)`, líneas ~546/593) no cambia — sigue siendo texto de solo estrellas rellenas, no forma parte de este componente de filtro.
- **`exercise-picker-dialog.component.ts`**: sustituir el bloque `div.difficulty-chips` con botones numéricos `1..5` (líneas ~308–317) por `<app-difficulty-filter [selectedDifficulties]="..." (difficultyToggled)="onToggleDifficulty($event)" />`. Nótese el cambio de tipo: `selectedDifficulties` pasa de `number[]` (con `.includes()`) a `Set<number>` (con `.has()`) para ser consistente con las otras dos páginas — actualizar `onToggleDifficulty` y el uso en el `computed` de filtrado en consecuencia.
- **`es.json`**: eliminar `exercise.filter.difficulty`, `library.chord.filter.difficulty`, `exercise_picker.filter.difficulty`; añadir `filter.difficulty`. Actualizar los `translate` en las 3 páginas para apuntar a la nueva clave.
