# ScalesExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-scales-execution`
- **File**: `frontend/src/app/infrastructure/exercises/scales-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'scales'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `scales`. Autosuficiente — carga su propia `Scale` (con digitaciones) a partir de `payload.scaleId`. Muestra la cabecera de la escala, un selector de modo de visualización (posición/nota/intervalo/dedo) y el diagrama de cada digitación aplicable. Ofrece un botón para indicar que el usuario ha terminado de practicar, lo que revela el formulario de Valoración/Notas en la carcasa. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>
@Input() bpm?: number | null
@Input() keybindings: ExecutionKeybindings | null = null   // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()
```

`payload`: `{ version: 1, scaleId: string, scaleFingerId: string | null, displayMode: ScaleDisplayMode, direction: ScaleDirection }`.

## State (interno)

```ts
scaleService = inject(ScaleService)

scale = signal<Scale | null>(null)
loading = signal(true)
error = signal(false)
currentDisplayMode = signal<ScaleDisplayMode>('note')   // inicializado desde payload.displayMode en ngOnInit

displayModes: Array<{ value: ScaleDisplayMode; label: string }> = [
  { value: 'empty', label: 'Posición' },
  { value: 'note', label: 'Nota' },
  { value: 'interval', label: 'Intervalo' },
  { value: 'finger', label: 'Dedo' },
]

shownFingerings = computed<ScaleFingering[]>(() => {
  const s = scale()
  if (!s) return []
  const fid = payload['scaleFingerId'] as string | null
  return fid ? s.fingerings.filter(f => f.id === fid) : s.fingerings
})

get scaleTypeLabel(): string  // scale()?.scaleType.name ?? ''
get directionLabel(): string  // mapea payload.direction a 'Ascendente' | 'Descendente' | 'Ambas'
```

## Template

```
@if loading()
  div.loading → 'common.loading' | translate
@else if error()
  div.error → 'exercise.scales.load_error' | translate
@else if scale()
  div.header
    div.scale-name → scale()!.name
    div.badges
      span.badge → scale()!.root
      span.badge → scaleTypeLabel
      span.badge.dir → directionLabel
      @if bpm
        span.badge → bpm + ' BPM'

  div.display-toggle
    @for m of displayModes; track m.value
      button.toggle-btn [class.active]="currentDisplayMode() === m.value" (click)="currentDisplayMode.set(m.value)"
        → m.label

  div.fingerings
    @for f of shownFingerings(); track f.id
      div.fingering-block
        div.fingering-title → f.label
        app-scale-fingering-diagram
          [fingering]: f
          [displayMode]: currentDisplayMode()
          [root]: scale()!.root
          [scaleType]: scale()!.scaleType
          size: "lg"

```

> **Corrección (issue #333, ADR-0044)**: el `div.scales-execution__footer` con el botón "Terminar" se eliminó — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar" para todos los tipos.
>
> **Corrección (issue #386, ADR-0049)**: implementa `start(): void` como no-op — la carga de la escala (`ngOnInit`) no es sensible al tiempo y sigue ocurriendo de inmediato; no hay ningún timer propio que arrancar.

## Interactions

- **ngOnInit()**: sin cambios respecto al comportamiento actual — lee `payload.displayMode` (si existe, lo aplica a `currentDisplayMode`), y `payload.scaleId`; si falta, `error.set(true)`. Si existe, `scaleService.getById(id)`; en caso de fallo, `error.set(true)`. Siempre `loading.set(false)` al finalizar.
- **finish()**: `this.completed.emit(null)`. `null` porque `scales` no es autoevaluable — el criterio de éxito, si existe, lo confirma el usuario manualmente vía el widget compartido de la carcasa. Llamado por el botón "Terminar" del shell compartido.

## Layout

Sin cambios en el layout existente (header, toggle, fingerings). Ya no hay footer propio.

## Responsive

Sin comportamiento especial.

## Loading state

Sin cambios — `div.loading` con el texto `common.loading` mientras `loading()` es `true`.

## Empty states

Sin cambios — `div.error` con `exercise.scales.load_error` si `error()` es `true` (payload sin `scaleId`, o fallo al cargar la escala).

## CSS classes

Todas las clases existentes (`.header`, `.scale-name`, `.badges`, `.badge`, `.badge.dir`, `.display-toggle`, `.toggle-btn`, `.toggle-btn.active`, `.fingerings`, `.fingering-block`, `.fingering-title`, `.loading`, `.error`) se mantienen sin cambios. `.scales-execution__footer` se eliminó junto con el botón "Terminar".

## i18n keys

| Key                          | Spanish                    |
| ---------------------------- | -------------------------- |
| `exercise.scales.load_error` | ya existente — sin cambios |

`scales.execution.finish` was removed (issue #333) — the "Terminar" trigger is now the shell's generic `execution.action.finish`.

## Validation

No aplica — sin campos, sin formulario propio.
