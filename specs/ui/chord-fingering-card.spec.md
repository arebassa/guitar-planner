# ChordFingeringCardComponent

## Metadata

- **Type**: component (shared, presentational)
- **Selector**: `app-chord-fingering-card`
- **File**: `frontend/src/app/infrastructure/library/chord-fingering-card.component.ts`

## Purpose

Tarjeta compacta que muestra un acorde por nombre junto a un diagrama pequeño con selector de digitación (`app-chord-fingering-picker`). Extraída como componente compartido para no duplicar el marcado/CSS de "acorde + digitación" entre los sitios que necesitan mostrar una lista de acordes seleccionados:

1. **`ChordProgressionFormComponent`** — lista ordenable (drag & drop) de acordes de una progresión. Ver `specs/ui/chord-progression-form.spec.md`.
2. **`ChordChangesExerciseFormComponent`** — lista (no ordenable) de acordes elegidos para un ejercicio `chord_changes`. Ver `specs/ui/chord-changes-exercise-form.spec.md`.

No incluye lógica de arrastre ni de orden: el contenedor que la usa decide si envuelve cada tarjeta en `cdkDrag` (progresiones) o simplemente las lista en una fila que envuelve (`flex-wrap`) sin reordenar (chord changes).

## Inputs / Outputs

| Name                  | Type                           | Required | Default | Description                                                            |
| --------------------- | ------------------------------ | -------- | ------- | ---------------------------------------------------------------------- |
| `[chordId]`           | `string`                       | yes      | —       | Id del acorde; se pasa a `app-chord-fingering-picker`                  |
| `[name]`              | `string`                       | yes      | —       | Nombre a mostrar (el consumidor ya lo resuelve vía `chordNameById`)    |
| `[fingeringId]`       | `string \| null`               | no       | `null`  | Digitación seleccionada actualmente                                    |
| `[showDelete]`        | `boolean`                      | no       | `false` | Muestra el botón de borrado (✕) en la esquina superior derecha         |
| `(fingeringIdChange)` | `EventEmitter<string \| null>` | —        | —       | Emitido cuando el usuario elige otra digitación en el picker           |
| `(deleted)`           | `EventEmitter<void>`           | —        | —       | Emitido al pulsar el botón de borrado (solo relevante si `showDelete`) |

## Template

```
div.cfc-card
  @if showDelete
    button.cfc-delete type="button" [attr.aria-label]: 'action.remove' | translate
      (click): deleted.emit()
      i.pi.pi-times

  app-chord-fingering-picker
    style: "width: 60px"
    [chordId]: chordId
    [value]: fingeringId
    (valueChange): fingeringIdChange.emit($event)

  span.cfc-name → {{ name }}
```

Nombre **debajo** del diagrama (no encima) — consistente con el patrón ya existente en `chord-progression-form` antes de esta extracción.

## CSS classes (component-scoped)

```css
.cfc-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 6px 6px;
  width: 72px;
  background: var(--surface-hover);
  border: 1px solid transparent;
  border-radius: 6px;
  box-sizing: border-box;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.cfc-card:hover {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 6%, var(--surface-hover));
}

.cfc-delete {
  position: absolute;
  top: -7px;
  right: -7px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: var(--surface-card);
  color: var(--text-color-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  opacity: 0;
}

.cfc-card:hover .cfc-delete {
  opacity: 1;
}

.cfc-delete:hover {
  color: #ef4444;
  background: color-mix(in srgb, #ef4444 15%, var(--surface-card));
}

.cfc-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-color);
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

## Notes for callers

- The chord diagram background (`#f5f5f5`, set inside `ChordDiagramComponent`/`svguitar`) is unchanged — this component only fixes sizing/layout around it, it does not restyle the diagram itself.
- Callers are responsible for the outer list/grid container (`flex-wrap` row, `cdkDrag` wrapper, etc.) — this component only renders one card.
