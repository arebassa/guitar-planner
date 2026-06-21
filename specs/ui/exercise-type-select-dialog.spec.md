# ExerciseTypeSelectDialog

## Metadata

- **Type**: dialog (modal)
- **Selector**: app-exercise-type-select-dialog
- **File**: frontend/src/app/infrastructure/exercises/exercise-type-select-dialog.component.ts
- **Triggered from**: ExercisesPageComponent — button "Nuevo ejercicio"

## Purpose

Modal dialog that lets the user pick an exercise type before navigating to the creation form. Opens when the user clicks the primary "Nuevo ejercicio" button on the exercises page. Selecting a type navigates to `/exercises/new/:type`.

## State

- `visible: boolean` — two-way bound input (`@Input() visible`, `@Output() visibleChange`) — controls dialog open/close
- `typeSelected: EventEmitter<string>` — emits the selected type string when the user clicks a type card
- `types: ExerciseTypeOption[]` — static list of 6 available types (defined as a module-level constant, never fetched from backend)

## Template

```
p-dialog
  [visible]: visible
  (visibleChange): visibleChange.emit($event)
  [header]: i18n: 'exercise.select_type_title'
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '560px', maxWidth: '95vw' }

  p.subtitle
    i18n: 'exercise.select_type_subtitle'

  div.type-grid
    @for opt of types
      button.type-card type="button" (click): select(opt.type)
        i.[opt.icon].type-card__icon
        div.type-card__text
          span.type-card__name  {{ opt.labelKey | translate }}
          span.type-card__desc  {{ opt.descKey | translate }}
```

## Exercise type list

| type                | icon               | labelKey                          | descKey                                |
| ------------------- | ------------------ | --------------------------------- | -------------------------------------- |
| `free`              | `pi pi-pencil`     | `exercise.type_free`              | `exercise.type_desc_free`              |
| `strumming`         | `pi pi-wave-pulse` | `exercise.type_strumming`         | `exercise.type_desc_strumming`         |
| `chord_changes`     | `pi pi-arrows-h`   | `exercise.type_chord_changes`     | `exercise.type_desc_chord_changes`     |
| `chord_progression` | `pi pi-list`       | `exercise.type_chord_progression` | `exercise.type_desc_chord_progression` |
| `scales`            | `pi pi-sort-alt`   | `exercise.type_scales`            | `exercise.type_desc_scales`            |
| `repertoire`        | `pi pi-book`       | `exercise.type_repertoire`        | `exercise.type_desc_repertoire`        |

## Interactions

- **select(type)**: emits `typeSelected(type)`, emits `visibleChange(false)` — closes dialog
- **Dialog close button / Escape**: `visibleChange.emit(false)` — no navigation, dialog just closes
- **Parent (ExercisesPageComponent)** handles `(typeSelected)` by calling `router.navigate(['/exercises', 'new', type])`

## Layout

### Dialog

Width: `560px`, capped at `95vw` on small screens. Non-draggable. Modal overlay.

### Type grid

`display: grid; grid-template-columns: 1fr 1fr; gap: 12px`. On mobile (< 480px): single column.

### Type card

```css
.type-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.type-card:hover {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}
```

### Type card icon

`font-size: 1.5rem; color: var(--primary-color); flex-shrink: 0; margin-top: 2px`

### Type card text

Column flex, `gap: 4px`. Name: `font-weight: 600; font-size: 0.95rem; color: var(--text-color)`. Desc: `font-size: 0.8rem; color: var(--text-color-secondary); line-height: 1.4`.

## Responsive

| Element             | Mobile (< 480px) | Desktop (≥ 480px) |
| ------------------- | ---------------- | ----------------- |
| Dialog width        | 95vw             | 560px             |
| Type grid           | 1 column         | 2 columns         |
| Type card icon size | 1.25rem          | 1.5rem            |

## CSS classes (component-scoped)

```css
.type-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

@media (max-width: 480px) {
  .type-grid {
    grid-template-columns: 1fr;
  }
}

.type-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-ground);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.type-card:hover {
  border-color: var(--primary-color);
  background: var(--surface-hover);
}

.type-card__icon {
  font-size: 1.5rem;
  color: var(--primary-color);
  flex-shrink: 0;
  margin-top: 2px;
}

.type-card__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.type-card__name {
  font-weight: 600;
  font-size: 0.95rem;
  color: var(--text-color);
}

.type-card__desc {
  font-size: 0.8rem;
  color: var(--text-color-secondary);
  line-height: 1.4;
}
```

## i18n keys

| Key                                    | Spanish                                      |
| -------------------------------------- | -------------------------------------------- |
| `exercise.select_type_title`           | Tipo de ejercicio                            |
| `exercise.select_type_subtitle`        | Elige el tipo de ejercicio que quieres crear |
| `exercise.type_free`                   | Libre                                        |
| `exercise.type_strumming`              | Rasgueo                                      |
| `exercise.type_chord_changes`          | Cambios de acorde                            |
| `exercise.type_chord_progression`      | Progresión de acordes                        |
| `exercise.type_scales`                 | Escalas                                      |
| `exercise.type_repertoire`             | Repertorio                                   |
| `exercise.type_desc_free`              | Ejercicio libre sin estructura fija          |
| `exercise.type_desc_strumming`         | Patrones de rasgueo con ritmo y figuración   |
| `exercise.type_desc_chord_changes`     | Cambios entre acordes con secuencia definida |
| `exercise.type_desc_chord_progression` | Progresiones de acordes en una tonalidad     |
| `exercise.type_desc_scales`            | Escalas y arpegios con patrón y posición     |
| `exercise.type_desc_repertoire`        | Pieza de repertorio con compositor y estado  |
