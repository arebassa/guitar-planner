# SpiderwalkExecution

## Metadata

- **Type**: component (interactive practice execution)
- **Selector**: `app-spiderwalk-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/spiderwalk-execution.component.ts`
- **Mounted by**: resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ADR-0042) cuando `currentExercise()!.snapshotExerciseType === 'spiderwalk'`.

## Purpose

Ejecución interactiva de un ejercicio `spiderwalk`: construye una partitura de AlphaTab a partir de los Steps del `SpiderwalkDrill` referenciado y reproduce el patrón con el propio motor de audio/cursor de AlphaTab, con un diagrama de mástil opcional sincronizado. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`) y `ADR-0050`.

## Payload

```ts
interface SpiderwalkPayloadV1 {
  version: 1
  spiderwalkDrillId: string
}
```

## Design references

Construcción de la partitura: idéntica lógica que `spiderwalk-drill-form.spec.md` (`buildScore()`, ver ese spec para el detalle completo del mapeo dedo/traste/cuerda/técnica → `Score`/`Track`/`Staff`/`Bar`/`Voice`/`Beat`/`Note` de AlphaTab, incluyendo la conversión de convención de cuerdas `alphaTabString = 7 - step.string` y el manejo de `isHammerPullOrigin`/`pickStroke`). La función es candidata a vivir en un util compartido (`frontend/src/app/infrastructure/shared/spiderwalk-score-builder.ts`) usado tanto por el formulario como por este componente — la única diferencia entre ambos usos es el tempo: aquí es el BPM real del Exercise (`this.bpm ?? 60`), no el tempo de referencia fijo de 60 del preview del formulario.

Inicialización de AlphaTab: mismo patrón que `guitar-pro-execution.component.ts` (import dinámico, `Environment.initializeMain` con los mismos `WORKER_SCRIPT`/`WORKLET_SCRIPT`, mismas opciones de `player`/`core`), pero usando `api.renderScore(score, [0])` en vez de `api.load(bytes)` — no hay fichero que cargar.

## State

```ts
@Input({ required: true }) payload!: Record<string, unknown>
@Input() bpm: number | null = null
@Input() keybindings: ExecutionKeybindings | null = null
@Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
@Input() maximized = false
@Output() readonly completed = new EventEmitter<boolean | null>()

get typedPayload(): SpiderwalkPayloadV1 {
  return this.payload as unknown as SpiderwalkPayloadV1
}

get effectiveBpm(): number {
  return this.bpm && this.bpm > 0 ? this.bpm : 60
}

drill = signal<SpiderwalkDrill | null>(null)
drillError = signal(false)

previewLoading = signal(true)   // true hasta que api.renderFinished dispara la primera vez
previewError = signal(false)

displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
showFretboard = signal(false)   // toggleable en cualquier momento, ver Pregunta 6
isPlaying = signal(false)       // actualizado vía api.playerStateChanged

currentStepIndex = signal<number | null>(null)   // sincronizado vía api.playedBeatChanged

currentStepMarker = computed<FretboardMarker[]>(() => {
  const idx = currentStepIndex()
  const d = drill()
  if (idx === null || !d) return []
  const step = d.steps[idx]
  return step ? [{ string: step.string, fret: step.fret }] : []
})

displayModeOptions = [
  { value: 'tab',      label: t.instant('exercise.spiderwalk.execution.display.tab') },
  { value: 'score',    label: t.instant('exercise.spiderwalk.execution.display.score') },
  { value: 'scoretab', label: t.instant('exercise.spiderwalk.execution.display.scoretab') },
]

spiderwalkDrillService = inject(SpiderwalkDrillService)
t = inject(TranslateService)

private api?: import('@coderline/alphatab').AlphaTabApi
private alphaTabModule?: typeof import('@coderline/alphatab')
private builtBeats: import('@coderline/alphatab').Beat[] = []   // paralelo a drill().steps, para mapear playedBeatChanged → índice
```

## Template

```
<div class="spiderwalk-execution">
  @if (drillError()) {
    <p-message severity="error">
      {{ 'exercise.spiderwalk.execution.drill_load_error' | translate }}
    </p-message>
  } @else if (drill(); as drill) {
    <div class="spiderwalk-header">
      <p-selectbutton
        [options]="displayModeOptions"
        optionLabel="label"
        optionValue="value"
        [ngModel]="displayMode()"
        [ngModelOptions]="{ standalone: true }"
        (onChange)="setDisplayMode($event.value)"
      />
      <p-button
        [text]="true"
        severity="secondary"
        [icon]="showFretboard() ? 'pi pi-eye-slash' : 'pi pi-eye'"
        [pTooltip]="
          (showFretboard()
            ? 'exercise.spiderwalk.execution.hide_fretboard'
            : 'exercise.spiderwalk.execution.show_fretboard'
          ) | translate
        "
        tooltipPosition="bottom"
        (onClick)="showFretboard.update((v) => !v)"
      />
    </div>

    <div class="tab-container-wrap">
      @if (previewLoading()) {
        <p-progressspinner [strokeWidth]="'3'" styleClass="tab-loading-spinner" />
      } @else if (previewError()) {
        <p-message severity="error">
          {{ 'exercise.spiderwalk.execution.render_error' | translate }}
        </p-message>
      }
      <div #tabContainer class="tab-container"></div>
    </div>

    @if (showFretboard()) {
      <div class="fretboard-section">
        <app-fretboard-svg
          [fretFrom]="1"
          [fretTo]="22"
          [strings]="[1,2,3,4,5,6]"
          [markers]="currentStepMarker()"
          [maximized]="maximized"
        />
      </div>
    }
  }
</div>
```

## Interactions

- **ngOnInit()**:
  1. Lee `spiderwalkDrillId` de `typedPayload`. Si falta: `drillError.set(true)`, return.
  2. `SpiderwalkDrillService.getById(id)` → `drill.set(result)`. En error: `drillError.set(true)`, return.
  3. `initAlphaTab()` (asíncrono).

- **initAlphaTab()** — igual patrón que `guitar-pro-execution.component.ts`:

  ```ts
  const alphaTab = await import('@coderline/alphatab')
  this.alphaTabModule = alphaTab
  alphaTab.Environment.initializeMain(
    (_settings, nameHint) => new Worker(WORKER_SCRIPT, { type: 'module', name: nameHint }),
    (context) => context.audioWorklet.addModule(WORKLET_SCRIPT),
  )
  const api = new alphaTab.AlphaTabApi(this.tabContainer!.nativeElement, {
    core: { fontDirectory: '/assets/alphatab/font/', useWorkers: true },
    player: {
      playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
      soundFont: '/assets/alphatab/soundfont/sonivox.sf2',
      outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
    },
    display: { staveProfile: alphaTab.StaveProfile.Tab }, // displayMode() por defecto = 'tab'
  })
  this.api = api
  api.isLooping = true // el patrón se repite indefinidamente hasta "Terminar" — nativo de AlphaTab, sin lógica propia
  api.error.on(() => this.previewError.set(true))
  api.renderFinished.on(() => this.previewLoading.set(false))
  api.playerStateChanged.on((e) =>
    this.isPlaying.set(e.state === alphaTab.synth.PlayerState.Playing),
  )
  api.playedBeatChanged.on((beat) => {
    const idx = this.builtBeats.indexOf(beat)
    this.currentStepIndex.set(idx >= 0 ? idx : null)
  })

  const { score, beats } = this.buildScore() // ver Design references — reutiliza spiderwalk-score-builder.ts
  this.builtBeats = beats
  api.renderScore(score, [0])
  ```

  **No se llama a `api.play()` aquí** — la reproducción no empieza hasta `start()` (ADR-0049).

- **buildScore()**: idéntica al `buildScore()` de `spiderwalk-drill-form.spec.md`, con una única diferencia: `score.tempo = this.effectiveBpm` en vez del tempo fijo de referencia (60) del formulario. Devuelve también el array de `Beat`s construidos en orden (`beats`), para poder mapear `playedBeatChanged` de vuelta al índice del step.

- **setDisplayMode(mode)**:
  - `displayMode.set(mode)`.
  - `if (!this.api) return`.
  - `this.api.settings.display.staveProfile = { tab: alphaTab.StaveProfile.Tab, score: alphaTab.StaveProfile.Score, scoretab: alphaTab.StaveProfile.ScoreTab }[mode]`.
  - `this.api.updateSettings()`. `this.api.render()`.

- **start()**: `this.api?.play()`.

- **finish()**: `this.api?.pause()`. `this.completed.emit(null)`.

- **pause()**: `this.api?.pause()`.

- **resume()**: `this.api?.play()`.

- **isPaused()**: `return !this.isPlaying()`.

- **ngOnDestroy()**: `this.api?.destroy()`.

## Layout

`.spiderwalk-execution`: `display: flex; flex-direction: column; height: 100%`.

`.spiderwalk-header`: `display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--surface-border); flex-shrink: 0; flex-wrap: wrap; gap: 8px`.

`.tab-container-wrap`: `position: relative; flex: 1; min-height: 200px`.

`.tab-container`: `width: 100%; height: 100%; overflow-x: auto; background: #fff` — igual convención que `.gp-tab-container` de `guitar_pro` y `.staff-container` de `sight_reading` (notación siempre sobre fondo blanco, independiente del tema oscuro de la app).

`.tab-loading-spinner`: `position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%)`.

`.fretboard-section`: `border-top: 1px solid var(--surface-border); padding: 16px; flex-shrink: 0; display: flex; justify-content: center; overflow-x: auto` — igual que `fretboard_sweep`/`sight_reading`.

## Responsive

| Elemento                        | Móvil (< 480px)                                   | Escritorio (≥ 480px)  |
| ------------------------------- | ------------------------------------------------- | --------------------- |
| `.spiderwalk-header`            | `flex-direction: column; align-items: flex-start` | `flex-direction: row` |
| `p-selectbutton` (display mode) | `width: 100%`                                     | `width: auto`         |
| `.tab-container`                | `min-height: 160px`                               | `min-height: 200px`   |

## Loading state

Mientras se resuelve `SpiderwalkDrillService.getById()`: no hay contenido propio que mostrar todavía — el shell muestra su propio esqueleto de carga general (no hay un `p-skeleton` específico de este componente; la carga es rápida y se resuelve antes de que el shell termine de montar). Si falla: `p-message severity="error"` con `'exercise.spiderwalk.execution.drill_load_error'`.

Mientras AlphaTab inicializa y renderiza por primera vez (`previewLoading()`): `p-progressspinner` centrado sobre `.tab-container-wrap`, superpuesto al contenedor (que ya está montado, ya que AlphaTab necesita el elemento DOM presente antes de poder inicializarse).

## Empty states

No aplica — un `SpiderwalkDrill` referenciado desde un Exercise siempre tiene al menos 1 step (validación del formulario, `spiderwalk-drill-form.spec.md`), así que nunca se da el caso de un drill sin steps en ejecución real.

## CSS classes (component-scoped)

```css
.spiderwalk-execution {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.spiderwalk-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--surface-border);
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
}

.tab-container-wrap {
  position: relative;
  flex: 1;
  min-height: 200px;
}

.tab-container {
  width: 100%;
  height: 100%;
  overflow-x: auto;
  background: #fff;
}

.tab-loading-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.fretboard-section {
  border-top: 1px solid var(--surface-border);
  padding: 16px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  overflow-x: auto;
}

@media (max-width: 479px) {
  .spiderwalk-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .spiderwalk-header p-selectbutton {
    width: 100%;
  }

  .tab-container-wrap {
    min-height: 160px;
  }
}
```

## i18n keys

| Key                                              | Spanish                          |
| ------------------------------------------------ | -------------------------------- |
| `exercise.spiderwalk.execution.drill_load_error` | Error al cargar el spiderwalk    |
| `exercise.spiderwalk.execution.render_error`     | Error al renderizar la partitura |
| `exercise.spiderwalk.execution.display.tab`      | Tablatura                        |
| `exercise.spiderwalk.execution.display.score`    | Pentagrama                       |
| `exercise.spiderwalk.execution.display.scoretab` | Ambos                            |
| `exercise.spiderwalk.execution.show_fretboard`   | Mostrar mástil                   |
| `exercise.spiderwalk.execution.hide_fretboard`   | Ocultar mástil                   |

## Validation

No aplica — componente de ejecución, sin formulario propio.
