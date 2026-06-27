# DifficultyFilterComponent

## Metadata

- **Type**: component
- **Selector**: `app-difficulty-filter`
- **File**: `frontend/src/app/infrastructure/shared/difficulty-filter.component.ts`
- **Usado desde**: panel lateral de filtros en `exercises-page`, `library-chords-page`, y cualquier página futura que filtre por dificultad

## Purpose

Muestra 5 chips de estrellas (★ a ★★★★★) para filtrar por dificultad. Multi-select: cada chip activa o desactiva un valor de dificultad de forma independiente.

## Inputs / Outputs

```ts
selectedDifficulties = input.required<Set<number>>()
difficultyToggled = output<number>()
```

## State (interno)

Ninguno — componente puramente presentacional. Todo el estado vive en el padre.

## Constants

```ts
const DIFFICULTY_VALUES = [1, 2, 3, 4, 5] as const
```

## Template

```
div.difficulty-filter
  @for d of difficultyValues; track d
    button.filter-chip type="button"
      [class.filter-chip--active]: selectedDifficulties().has(d)
      (click): difficultyToggled.emit(d)
      {{ '★'.repeat(d) }}
```

## CSS classes

```css
.difficulty-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.filter-chip {
  height: 28px;
  padding: 0 8px;
  min-width: 36px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.8rem;
  font-family: inherit;
  cursor: pointer;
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

## Accessibility

- Cada `button` tiene `aria-pressed` reflejando si está activo: `[attr.aria-pressed]="selectedDifficulties().has(d)"`.
- `aria-label` con el texto descriptivo: `[attr.aria-label]="d + ' estrellas'"`.

## Usage example

```html
<!-- En el padre -->
<app-difficulty-filter
  [selectedDifficulties]="selectedDifficulties()"
  (difficultyToggled)="onDifficultyToggle($event)"
/>
```

El padre es responsable de:

- Mantener el signal `selectedDifficulties = signal<Set<number>>(new Set())`
- Implementar `onDifficultyToggle(d: number)`: crear `new Set(selectedDifficulties())`, añadir o eliminar `d`, y hacer `selectedDifficulties.set(newSet)`
