# CagedExecutionComponent

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-caged-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/caged-execution.component.ts`
- **Mounted by**: resolved dynamically via `ExerciseTypePlugin.executionComponent` (ADR-0042) when `currentExercise()!.snapshotExerciseType === 'caged'`. Requires adding `executionComponent: CagedExecutionComponent` and `hasMaximizableContent: true` to `CagedExerciseTypePlugin` (`frontend/src/app/infrastructure/exercise-types/caged-exercise-type.plugin.ts`), which today only implements `defaultPayload()` — form-only, per ADR-0054.

## Purpose

Componente de ejecución del tipo `caged`. Carga el `Chord` referenciado y sus `ChordFingering` con `cagedShape` etiquetado, construye la secuencia de formas a mostrar (orden fijo CAGED, orden personalizado, o aleatorio con reshuffle en cada vuelta), y hace avanzar un cursor por esa secuencia — automáticamente a un tempo fijo (BPM) o manualmente mediante "Siguiente" — mostrando siempre la letra de la forma activa y, tras pulsar "Pista" una vez, también su diagrama de digitación (que permanece visible el resto de la ejecución). Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>
// { version: 1, chordId: string, selectedShapes: CagedShapeLetter[],
//   sequenceType: 'fixed' | 'custom' | 'random', customOrder?: CagedShapeLetter[],
//   advanceMode: 'bpm' | 'manual', beatsPerShape: number }
@Input() bpm: number | null = null                             // usado en advanceMode 'bpm'
@Input() keybindings: ExecutionKeybindings | null = null
@Input() guitarProDisplay: GuitarProDisplayPreferences | null = null  // no usado, parte de la interfaz
@Input() maximized = false
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State

```ts
type CagedSequenceType = 'fixed' | 'custom' | 'random'
type CagedAdvanceMode = 'bpm' | 'manual'

private readonly chordService = inject(ChordService)
private readonly fingeringService = inject(ChordFingeringService)
private readonly beatCursor = inject(BeatCursorService)
private readonly el = inject(ElementRef)

readonly chord = signal<Chord | null>(null)
readonly loading = signal(true)
readonly loadError = signal(false)

// Solo las formas seleccionadas que SIGUEN teniendo un ChordFingering con ese
// cagedShape (una forma puede haber perdido su tag desde que se creó el
// ejercicio — se resuelve en vivo, nunca desde un snapshot, igual que el
// formulario; ver CONTEXT.md, entrada "CAGED").
readonly fingeringByLetter = signal<Map<CagedShapeLetter, ChordFingering>>(new Map())

readonly sequence = signal<CagedShapeLetter[]>([])   // orden de la vuelta actual
readonly cursorIndex = signal(0)

// Una vez true, no vuelve a false en toda la ejecución (ni al cambiar de
// forma ni al empezar una nueva vuelta) — ver CONTEXT.md, entrada "CAGED":
// "a diferencia de Degree Changes ... permanece revelado el resto de la
// ejecución ... el objetivo es refuerzo progresivo, no un quiz".
readonly hintRevealed = signal(false)

readonly currentLetter = computed<CagedShapeLetter | null>(
  () => this.sequence()[this.cursorIndex()] ?? null,
)
readonly currentFingering = computed<ChordFingering | null>(() => {
  const letter = this.currentLetter()
  return letter ? (this.fingeringByLetter().get(letter) ?? null) : null
})

readonly nextKeyLabel = computed(() =>
  keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote),
)

// Maximized Execution Mode (mismo mecanismo que Degree Changes/Chord
// Changes) — ancho real del host vía ResizeObserver.
private resizeObserver: ResizeObserver | null = null
private readonly containerWidth = signal(0)

// payload getters privados (mismo patrón que ChordChangesExecutionComponent)
private get chordId(): string { return this.payload['chordId'] as string }
private get selectedShapes(): CagedShapeLetter[] { return (this.payload['selectedShapes'] as CagedShapeLetter[]) ?? [] }
private get sequenceType(): CagedSequenceType { return (this.payload['sequenceType'] as CagedSequenceType) ?? 'fixed' }
private get customOrder(): CagedShapeLetter[] { return (this.payload['customOrder'] as CagedShapeLetter[]) ?? [] }
private get advanceMode(): CagedAdvanceMode { return (this.payload['advanceMode'] as CagedAdvanceMode) ?? 'bpm' }
private get beatsPerShape(): number { return (this.payload['beatsPerShape'] as number) ?? 4 }
```

`CAGED_SHAPE_LETTERS = ['C', 'A', 'G', 'E', 'D']` (mismo array constante que ya usa `caged-exercise-form.component.ts`, duplicado aquí — no se extrae a domain porque ninguno de los dos ficheros comparte más lógica que este único array).

## Template

```
div.caged-execution

  @if loadError()
    div.loading-screen
      p-message severity="error" [text]: 'exercise.caged.execution.load_error' | translate

  @else if loading()
    div.loading-screen
      p-skeleton height="48px" styleClass="w-full mb-3"
      p-skeleton height="180px" styleClass="w-full"

  @else
    div.exec-screen
      div.exec-header
        span.exec-title  {{ chord()!.name }}

      div.shape-strip
        @for (letter of sequence(); track $index; let i = $index)
          div.shape-chip
            [class.active]: cursorIndex() === i
            [style.min-width.px]: maximized ? shapeChipMinWidth() : null
            [style.padding]: maximized ? shapeChipPaddingV() + 'px ' + shapeChipPaddingH() + 'px' : null
            [style.font-size.px]: maximized ? shapeChipFontSize() : null
            {{ letter }}

      div.diagram-wrapper
        [style.width.px]: maximized ? diagramWrapperWidth() : null
        @if hintRevealed() && currentFingering(); as fingering
          app-chord-diagram [fingeringData]: fingering.fingeringData
        @else
          div.diagram-placeholder
            i.pi.pi-eye-slash

      div.exec-controls
        @if !hintRevealed()
          p-button severity="secondary"
            [label]: 'exercise.caged.execution.reveal' | translate
            icon: 'pi pi-eye'
            (onClick): revealHint()

        @if advanceMode === 'manual'
          p-button severity="primary"
            [label]: 'exercise.caged.execution.next' | translate
            icon: 'pi pi-forward'
            (onClick): advanceShape()
            [pTooltip]: nextKeyLabel()
            tooltipPosition: 'top'
```

## Interactions

### `ngOnInit()`

1. `document.addEventListener('keydown', this.onKeydown)`.
2. Arranca `ResizeObserver` sobre `el.nativeElement`, actualizando `containerWidth`.
3. Si `!this.chordId` → `loadError.set(true)`, `loading.set(false)`, return.
4. `try`: `chord.set(await chordService.getById(chordId))`; `fingerings = await fingeringService.getAll(chordId)`.
5. `fingeringByLetter.set(new Map(fingerings.filter(f => f.cagedShape && selectedShapes.includes(f.cagedShape)).map(f => [f.cagedShape!, f])))`.
6. `buildSequence()`. Si el resultado está vacío (ninguna forma seleccionada sigue etiquetada) → `loadError.set(true)`.
7. `catch` (fallo de red/chord no encontrado) → `loadError.set(true)`.
8. `finally` → `loading.set(false)`.

### `buildSequence(): CagedShapeLetter[]` (privado)

```ts
const valid = this.selectedShapes.filter((l) => this.fingeringByLetter().has(l))
if (valid.length === 0) return []

let ordered: CagedShapeLetter[]
if (this.sequenceType === 'fixed') {
  ordered = CAGED_SHAPE_LETTERS.filter((l) => valid.includes(l))
} else if (this.sequenceType === 'custom') {
  ordered = this.customOrder.filter((l) => valid.includes(l))
} else {
  ordered = this.shuffle(valid)
}
this.sequence.set(ordered)
this.cursorIndex.set(0)
return ordered
```

`shuffle()`: mismo Fisher–Yates ya usado en `ChordChangesExecutionComponent`.

### `start()`

Si `advanceMode === 'bpm'` → `startBpmTimer()`. Si `'manual'`, no-op (nada que arrancar).

### `startBpmTimer()` (privado)

Mismo patrón que `DegreeChangesExecutionComponent` — el propio componente gestiona `sequence`/`cursorIndex`; `BeatCursorService` actúa solo de metrónomo:

```ts
this.beatCursor.start({
  bpm: this.bpm || 60,
  itemCount: 1,
  beatsPerItem: this.beatsPerShape,
  loop: true,
  onBeat: () => {},
  onAdvance: () => this.advanceShape(),
})
```

### `advanceShape()`

1. Si `cursorIndex() >= sequence().length - 1`:
   - Si `sequenceType === 'random'` → `buildSequence()` (nuevo shuffle para la vuelta siguiente — "reshuffled each lap", ver CONTEXT.md).
   - Si no (`fixed`/`custom`) → `cursorIndex.set(0)` (la secuencia ya construida se reutiliza tal cual, no se reconstruye).
2. Si no → `cursorIndex.update(n => n + 1)`.
3. `scrollActiveToCenter()`.

`hintRevealed` no se toca en ningún punto de este método — una vez `true`, se queda `true` para el resto de la ejecución, incluidas vueltas posteriores.

### `scrollActiveToCenter()` (privado)

Idéntico a `DegreeChangesExecutionComponent`: `setTimeout(() => this.el.nativeElement.querySelector('.shape-chip.active')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }), 0)`.

### `revealHint()`

`hintRevealed.set(true)`. No es un toggle — no existe forma de volver a `false` (el botón desaparece del DOM una vez pulsado, ver Template).

### `finish()`

1. `beatCursor.stop()`.
2. `completed.emit(null)`.

### `pause()` / `resume()` / `isPaused()`

Delegan en `beatCursor`, igual que Degree Changes. En `advanceMode === 'manual'` son no-ops seguros (no hay timer corriendo).

### `onKeydown(e: KeyboardEvent)`

- Si `e.target` es `<input>`/`<textarea>` → return.
- Si `loading()` o `loadError()` → return.
- Si `matchesKey(e, keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)` → `e.preventDefault()`; `advanceShape()`.

### `ngOnDestroy()`

- `beatCursor.stop()`.
- `document.removeEventListener('keydown', this.onKeydown)`.
- `resizeObserver?.disconnect()`.

### Maximized Execution Mode

Mismo mecanismo que `DegreeChangesExecutionComponent` (issue #377) — no es un `computed()` porque `maximized` es un `@Input` plano, no señal:

```ts
private readonly NORMAL_SHELL_WIDTH = 960
private readonly MAX_SCALE = 4
private readonly BASE_SHAPE_CHIP_MIN_WIDTH = 56
private readonly BASE_SHAPE_CHIP_PADDING_V = 8
private readonly BASE_SHAPE_CHIP_PADDING_H = 12
private readonly BASE_SHAPE_CHIP_FONT_SIZE = 22.4 // 1.4rem a 16px raíz
private readonly BASE_DIAGRAM_WRAPPER_WIDTH = 180 // mismo tamaño estándar que usa app-chord-diagram en el resto de la app (issue #426)

maximizedScale(): number {
  if (!this.maximized) return 1
  const available = this.containerWidth()
  if (!available) return 1
  return Math.min(this.MAX_SCALE, Math.max(1, available / this.NORMAL_SHELL_WIDTH))
}

shapeChipMinWidth(): number { return this.BASE_SHAPE_CHIP_MIN_WIDTH * this.maximizedScale() }
shapeChipPaddingV(): number { return this.BASE_SHAPE_CHIP_PADDING_V * this.maximizedScale() }
shapeChipPaddingH(): number { return this.BASE_SHAPE_CHIP_PADDING_H * this.maximizedScale() }
shapeChipFontSize(): number { return this.BASE_SHAPE_CHIP_FONT_SIZE * this.maximizedScale() }
diagramWrapperWidth(): number { return this.BASE_DIAGRAM_WRAPPER_WIDTH * this.maximizedScale() }
```

Al elegir "toda la tarjeta escalada junta" (no solo el diagrama), tanto `.shape-chip` como `.diagram-wrapper` se escalan por el mismo factor `maximizedScale()` — `app-chord-diagram` ya rellena su contenedor al 100% de ancho con `aspect-ratio` fijo (ver `chord-diagram.component.ts`), así que basta con escalar el ancho de `.diagram-wrapper`.

## Layout

```
div.exec-screen        — flex column, height 100%
  div.exec-header      — flex row, centrado; nombre del acorde; border-bottom
  div.shape-strip       — flex row, gap 8px, centrado, wrap; padding 16px
  div.diagram-wrapper   — centrado horizontalmente, margin 0 auto; padding 8px 16px 20px
  div.exec-controls     — flex row, gap 8px, centrado; padding 12px 16px; border-top
```

### Dimensiones

- `.shape-chip`: ancho mínimo `56px`; padding `8px 12px`; `font-size: 1.4rem`; activo → `border-color: var(--primary-color)`, `background: color-mix(in srgb, var(--primary-color) 12%, transparent)` (idéntico a `.chord-slot`/`.chord-slot.active` de Degree Changes).
- `.diagram-wrapper`: `width: 180px` (sin maximizar); `.diagram-placeholder` con la misma `aspect-ratio: 0.93` que `app-chord-diagram` para no dar saltos de layout al revelar.

## Responsive

| Elemento              | Móvil (< 480px)                     | Escritorio (≥ 480px)                 |
| --------------------- | ----------------------------------- | ------------------------------------ |
| `.shape-chip`         | `min-width: 48px; padding: 6px 8px` | `min-width: 56px; padding: 8px 12px` |
| `.shape-chip` (texto) | `font-size: 1.2rem`                 | `font-size: 1.4rem`                  |
| `.diagram-wrapper`    | `width: 140px`                      | `width: 180px`                       |
| `.exec-controls`      | `flex-wrap: wrap; gap: 8px`         | `flex-direction: row; gap: 8px`      |
| `.exec-header`        | `padding: 8px 12px`                 | `padding: 10px 16px`                 |

## Loading state

Mientras `loading()`: dos `p-skeleton` dentro de `.loading-screen` (48px + 180px, el segundo ya anticipa la altura del diagrama). Si `loadError()` (chordId ausente, fallo de red, chord no encontrado, o ninguna forma seleccionada sigue etiquetada): `p-message severity="error"` con `exercise.caged.execution.load_error` — una sola causa raíz mostrada de forma genérica, misma convención que Chord Changes/Degree Changes (no se distingue el motivo exacto al usuario).

## Empty states

No aplica como lista vacía — el caso "ninguna forma sigue etiquetada" se trata como `loadError` (arriba), no como una lista vacía renderizada. El estado "diagrama aún no revelado" no es un empty state sino una decisión de UX intencional: `.diagram-placeholder` (icono `pi-eye-slash` centrado, sin texto) ocupa el mismo espacio que ocuparía el diagrama, evitando saltos de layout cuando se revela.

## CSS classes (component-scoped)

```css
.caged-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.loading-screen {
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 480px;
  margin: 0 auto;
  width: 100%;
}

.exec-screen {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.exec-header {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
}

.exec-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text-color-secondary);
}

.shape-strip {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  flex-shrink: 0;
}

.shape-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 56px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 2px solid var(--surface-border);
  background: var(--surface-card);
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text-color);
  font-family: var(--font-mono, monospace);
  line-height: 1;
  user-select: none;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.shape-chip.active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  color: var(--primary-color);
}

.diagram-wrapper {
  width: 180px;
  margin: 0 auto;
  padding: 8px 16px 20px;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.diagram-placeholder {
  width: 100%;
  aspect-ratio: 0.93;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed var(--surface-border);
  border-radius: 8px;
  color: var(--text-color-secondary);
  font-size: 2rem;
}

.exec-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--surface-border);
  flex-shrink: 0;
  flex-wrap: wrap;
}

.w-full {
  width: 100%;
}

@media (max-width: 479px) {
  .shape-chip {
    min-width: 48px;
    padding: 6px 8px;
    font-size: 1.2rem;
  }

  .diagram-wrapper {
    width: 140px;
  }

  .exec-header {
    padding: 8px 12px;
  }
}
```

## i18n keys

| Key                                   | Spanish                      |
| ------------------------------------- | ---------------------------- |
| `exercise.caged.execution.load_error` | Error al cargar el ejercicio |
| `exercise.caged.execution.reveal`     | Pista                        |
| `exercise.caged.execution.next`       | Siguiente                    |

Namespace `exercise.caged.execution.*`, extendiendo el namespace `exercise.caged.*` ya existente del formulario (no el patrón `[type].execution.*` de nivel superior que usa `degree_changes.execution.*`, porque el namespace ya establecido para este tipo está anidado bajo `exercise`).

## Validation

Sin formulario. No hay `app-validation-summary`. El criterio de éxito (si lo hay) lo gestiona el widget compartido del shell (`ExerciseExecutionShellComponent`, ADR-0044) — este componente no lo renderiza, igual que `DegreeChangesExecutionComponent`.
