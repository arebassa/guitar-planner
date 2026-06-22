# ChordFingeringEditorComponent

## Metadata

- **Type**: shared component
- **Selector**: `app-chord-fingering-editor`
- **File**: `frontend/src/app/infrastructure/library/chord-fingering-editor.component.ts`

## Purpose

Editor de digitaciones de acordes. Muestra un mástil SVG interactivo donde el usuario puede definir qué cuerdas están presionadas, abiertas, silenciadas y si hay cejilla. Actúa como campo de formulario reutilizable.

## Inputs / Outputs

- `@Input({ required: true }) form: FormGroup<ChordFingeringFormControls>` — grupo de controles del formulario
- `@Output() touched: EventEmitter<void>` — emitido en la primera interacción del usuario

## Utility exports

```typescript
createChordFingeringFormControls(): ChordFingeringFormControls
// Crea los controles del formulario con los valores iniciales por defecto:
// - label: '' (required)
// - startFret: 1
// - strings: 6 cuerdas abiertas
// - barre: null

extractChordFingeringData(form): ChordFingeringData
// Extrae un ChordFingeringData { version: 1, startFret, strings, barre } del formulario
```

## State (señales internas)

- `strings = signal<StringState[]>(...)` — estado de las 6 cuerdas; sincronizado con `form.controls.strings`
- `barre = signal<BarreData | null>(null)` — cejilla activa; sincronizado con `form.controls.barre`

Ambas señales se sincronizan con el formulario en `ngOnInit` (modo edición) y se actualizan junto al formulario en cada interacción.

## Modelo de datos

### Cuerdas

El modelo `strings[]` tiene índice 0=cuerda aguda (mi 1ª) y índice 5=cuerda grave (mi 6ª).

```typescript
type StringState =
  | { type: 'fret'; fret: number } // traste absoluto
  | { type: 'open' }
  | { type: 'muted' }
```

### Cejilla

```typescript
interface BarreData {
  fret: number // traste absoluto
  fromString: number // cuerda grave (número alto, lado izquierdo en SVG)
  toString: number // cuerda aguda (número bajo, lado derecho en SVG)
}
```

Convención svguitar: `fromString >= toString`. El rango se calcula automáticamente a partir de las notas que coincidan con ese traste.

### Persistencia

`ChordFingeringData { version: 1, startFret, strings, barre }` se construye mediante `extractChordFingeringData(form)` antes de guardar.

## Layout SVG

Constantes de geometría:

| Constante   | Valor | Descripción                        |
| ----------- | ----- | ---------------------------------- |
| `ML`        | 28    | Margen izquierdo (espacio números) |
| `MT`        | 46    | Margen superior (símbolos O/X)     |
| `SS`        | 44    | Separación entre cuerdas           |
| `FS`        | 50    | Separación entre trastes           |
| `NR`        | 12    | Radio de los círculos de nota      |
| `FRET_ROWS` | 5     | Trastes visibles                   |
| `SVG_W`     | 288   | `ML + 5*SS + 20`                   |
| `SVG_H`     | 308   | `MT + FRET_ROWS*FS + 12`           |

Mapeo de columnas SVG: columna 0 = izquierda = cuerda 6 (mi grave), columna 5 = derecha = cuerda 1 (mi aguda). Por tanto: `strX(si) = ML + (5 - si) * SS`.

## Template

```
div.editor-wrap
  p-floatlabel
    input pInputText [formControl]="form.controls.label"
    label: 'library.chord.fingering.label' | translate

  div.fretboard-section
    div.fretboard-wrap
      svg.fretboard-svg [viewBox]="..." [width]="..." [height]="..."
        // (ver sección SVG abajo)

      p.hint   → i18n: 'library.chord.fingering.hint'

      div.start-fret-row
        label → i18n: 'library.chord.fingering.start_fret'
        p-inputnumber [formControl]="form.controls.startFret" [min]=1 [max]=17 [showButtons] [step]=1

      @if barre()
        div.barre-info
          span → i18n: 'library.chord.fingering.barre_at' + barre().fret
          p-button [text] severity="secondary" size="small" icon="pi pi-times" (onClick)="clearBarre()"

    div.preview-wrap
      label → i18n: 'library.chord.fingering.preview'
      div.preview-diagram #diagram
```

## Contenido del SVG (orden de renderizado)

El orden de capas importa para la captura de eventos de click:

```
1. Líneas de cuerdas (líneas verticales)
2. Cejuela / nut (línea horizontal superior, gruesa si startFret=1)
3. Líneas de traste (líneas horizontales)
4. Etiquetas numéricas de traste (texto izquierdo)
5. Barra de cejilla (rect redondeado, si barre() !== null)
6. Círculos de nota presionada
7. Símbolos O / ✕ sobre la cejuela (cuerdas abiertas/silenciadas)
8. Rectángulos transparentes de cabecera (click = toggleHeader)
9. Rectángulos transparentes de celda de traste (click = toggleFretCell)
10. Rectángulos transparentes de strip de cejilla (click = toggleBarre)  ← último, encima de todo
```

**Crítico**: los strips de cejilla (izq. de los números de traste, x=0..ML-2) deben renderizarse DESPUÉS de las celdas de traste para quedar encima en z-order. Si se renderizan antes, el click en un número de traste activaría la cuerda 6 en lugar de la cejilla.

## Interacciones

| Zona clickable                                           | Acción                                                                                                       | Lógica                                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Cabecera (sobre cejuela) — `toggleHeader(si)`            | Cicla: `fret` → `open` → `muted` → `open`                                                                    | Solo afecta al índice de cuerda indicado                                                                         |
| Celda de traste — `toggleFretCell(si, fret)`             | Añade/elimina nota: si ya es ese traste → `open`; si otro traste → actualiza; si `open`/`muted` → añade nota | Solo afecta al índice de cuerda indicado                                                                         |
| Strip izquierdo (número de traste) — `toggleBarre(fret)` | Activa cejilla en ese traste o la elimina si ya está activa                                                  | `fromString`/`toString` se calculan desde las notas existentes en ese traste; si ninguna, cejilla completa (6→1) |

## `renderDiagram()`

Llama a `svguitar` con los datos actuales para dibujar el preview en `div.preview-diagram`. Siempre lee las señales síncronamente antes de la importación dinámica:

```typescript
private renderDiagram(): void {
  const strings = this.strings()   // síncronos
  const barre = this.barre()
  const startFret = this.startFretVal()
  void import('svguitar').then(({ SVGuitarChord, OPEN, SILENT }) => {
    // usa las variables capturadas, nunca las señales dentro del .then()
  })
}
```

## CSS classes

```css
.editor-wrap {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.fretboard-section {
  display: flex;
  gap: 32px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.fretboard-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fretboard-svg {
  display: block;
  overflow: visible;
  user-select: none;
}
.start-fret-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.barre-info {
  font-size: 0.8rem;
  color: var(--text-color-secondary);
}
.preview-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.preview-diagram {
  width: 160px;
}
.hint {
  font-size: 0.75rem;
  color: var(--text-color-secondary);
  opacity: 0.7;
  max-width: 288px;
}
```

## i18n keys

| Key                                    | Español                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| `library.chord.fingering.label`        | Nombre                                                                                |
| `library.chord.fingering.start_fret`   | Traste inicial                                                                        |
| `library.chord.fingering.preview`      | Vista previa                                                                          |
| `library.chord.fingering.barre_at`     | Cejilla en traste                                                                     |
| `library.chord.fingering.toggle_barre` | Activar/desactivar cejilla en este traste                                             |
| `library.chord.fingering.hint`         | Clic en cuerda: nota · Clic en número: cejilla · Clic en cabecera: abierta/silenciada |

## Tests

Archivo: `frontend/src/app/infrastructure/library/chord-fingering-editor.component.spec.ts`

Cobertura:

- `createChordFingeringFormControls` — valores iniciales, validación de label
- `extractChordFingeringData` — versión, todos los campos, barre null
- Geometría SVG: `colX`, `strX`, `fretY`, `cellCY` — matemática pura
- `startFretVal` — lectura del control del formulario
- `noteRow` — null para open/muted, fila correcta, fuera de ventana, desplazamiento
- `barreRow` — null sin cejilla, fila correcta, fuera de ventana
- `barreX1` / `barreX2` — sin cejilla, cejilla completa, cejilla parcial
- `toggleHeader` — ciclo fret→open→muted→open, aislamiento de índice, sincronía con formulario
- `toggleFretCell` — añadir nota, toggle off, mover, desde silenciada, aislamiento, sincronía
- `setBarreRow` — cejilla completa por defecto, cálculo desde notas existentes, un solo string
- `toggleBarre` — activar, desactivar mismo traste, reemplazar
- `clearBarre` — señal y control del formulario
- `ngOnInit` — precarga de strings y barre desde formulario (modo edición)
