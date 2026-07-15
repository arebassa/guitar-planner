# RepertoireExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-repertoire-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/repertoire-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'repertoire'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `repertoire`. Muestra título, artista, sección, estado de trabajo y progreso de BPM a partir del payload — información que hoy **no se muestra en ningún sitio** durante la ejecución (el formulario de creación de `repertoire` es un placeholder sin implementar, así que los ejercicios sembrados hoy no tienen estos campos rellenos; el componente los muestra en cuanto existan). Ofrece un botón para indicar que el usuario ha terminado de practicar, lo que revela el formulario de Valoración/Notas en la carcasa. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>
@Input() bpm: number | null = null                              // sin usar
@Input() keybindings: ExecutionKeybindings | null = null         // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()

interface RepertoirePayloadV1 {
  version: 1
  title: string
  artist: string | null
  section: string | null
  status: string | null       // clave de catalog 'repertoire_status', p.ej. 'reading'
  currentBpm: number | null
  targetBpm: number | null
}
```

## State (interno)

```ts
catalogSvc = inject(CatalogService)

statusI18nKey = signal<string | null>(null)   // resuelto en ngOnInit contra el catálogo 'repertoire_status'

get title(): string { return (this.payload['title'] as string) ?? '' }
get artist(): string | null { return (this.payload['artist'] as string) ?? null }
get section(): string | null { return (this.payload['section'] as string) ?? null }
get currentBpm(): number | null { return (this.payload['currentBpm'] as number) ?? null }
get targetBpm(): number | null { return (this.payload['targetBpm'] as number) ?? null }

bpmProgress = computed<number | null>(() => {
  const cur = this.currentBpm
  const tgt = this.targetBpm
  if (cur === null || tgt === null || tgt === 0) return null
  return Math.min(100, Math.round((cur / tgt) * 100))
})
```

## Template

```
div.repertoire-execution

  // CABECERA — título + artista + sección
  div.repertoire-header
    h2.repertoire-title {{ title }}
    @if artist
      span.repertoire-artist {{ artist }}
    @if section
      span.repertoire-section
        i.pi.pi-tag
        {{ section }}

  // ESTADO DE TRABAJO (solo si el payload trae status)
  @if statusI18nKey()
    div.status-row
      span.status-label → 'exercise.repertoire.field.status' | translate
      p-tag [value]="statusI18nKey() | translate" severity="secondary"

  // PROGRESO DE BPM (solo si ambos BPM están definidos)
  @if currentBpm !== null && targetBpm !== null
    div.bpm-progress
      div.bpm-progress__values
        span.bpm-current {{ currentBpm }}
          span.bpm-unit  bpm
        i.pi.pi-arrow-right.bpm-arrow
        span.bpm-target {{ targetBpm }}
          span.bpm-unit  bpm
      p-progressbar
        [value]="bpmProgress()"
        [showValue]="false"
        styleClass="bpm-bar"

  // Solo BPM actual (sin objetivo)
  @else if currentBpm !== null && targetBpm === null
    div.bpm-solo
      i.pi.pi-wave-pulse
      span {{ currentBpm }} bpm

```

> **Corrección (issue #333, ADR-0044)**: el `div.repertoire-execution__footer` con el botón "Terminar" se eliminó — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar" para todos los tipos.
>
> **Corrección (issue #386, ADR-0049)**: implementa `start(): void` como no-op — es un componente puramente informativo, no hay ningún timer propio que arrancar.

## Interactions

- **ngOnInit()**: si `payload.status` es una cadena no vacía, llama `catalogSvc.getValues('repertoire_status')`, busca la entrada cuyo `key === payload.status` y guarda su `i18nKey` en `statusI18nKey`. Si no hay `status`, o la entrada no se encuentra, `statusI18nKey` queda `null` y la fila de estado no se muestra.
- **finish()**: `this.completed.emit(null)`. `null` porque `repertoire` no es autoevaluable — el criterio de éxito, si existe, lo confirma el usuario manualmente vía el widget compartido de la carcasa. Llamado por el botón "Terminar" del shell compartido.

## Layout

```
div.repertoire-execution        // display: flex; flex-direction: column; gap: 20px; padding: 32px;
  div.repertoire-header         // display: flex; flex-direction: column; gap: 4px;
  div.status-row
  div.bpm-progress | div.bpm-solo
```

`.bpm-progress__values`: fila centrada — `currentBpm` (grande, `--primary-color`) → flecha → `targetBpm` (gris secundario).

## Responsive

| Elemento                | Móvil (< 480px)   | Escritorio (≥ 480px) |
| ----------------------- | ----------------- | -------------------- |
| `.bpm-progress__values` | `flex-wrap: wrap` | fila única           |

## Loading state

No aplica — no hay carga async propia (el catálogo se resuelve en segundo plano; si tarda, la fila de estado simplemente no aparece hasta resolverse).

## Empty states

Si el payload no trae `status`, no se muestra la fila de estado. Si no trae ni `currentBpm` ni `targetBpm`, no se muestra ningún bloque de BPM. Si `title` falta (payload vacío, como el único ejercicio `repertoire` sembrado hoy — ver Purpose), la cabecera muestra un título vacío; no se oculta la sección, ya que el título es semánticamente obligatorio una vez exista el formulario.

## CSS classes

```css
.repertoire-execution {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 32px;
}
.repertoire-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.repertoire-title {
  font-size: var(--text-xl);
  font-weight: 700;
  color: var(--primary-color);
  margin: 0;
}
.repertoire-artist {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
}
.repertoire-section {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}
.status-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.status-label {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.bpm-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bpm-progress__values {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}
.bpm-current {
  font-size: var(--text-2xl);
  font-weight: 700;
  color: var(--primary-color);
}
.bpm-target {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--text-color-secondary);
}
.bpm-unit {
  font-size: var(--text-sm);
  font-weight: 400;
  margin-left: 2px;
}
.bpm-arrow {
  color: var(--text-color-secondary);
  font-size: 1.2rem;
}
.bpm-solo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: var(--text-lg);
  color: var(--text-color-secondary);
}

@media (max-width: 479px) {
  .bpm-progress__values {
    flex-wrap: wrap;
  }
}
```

## i18n keys

| Key                                | Spanish           |
| ---------------------------------- | ----------------- |
| `exercise.repertoire.field.status` | Estado de trabajo |

`catalog.repertoire_status.*` (reading/memorization/cleaning/tempo/interpretation/maintenance) ya existen — provienen del propio `CatalogValue` sembrado (`backend/prisma/seed.ts`), no se redefinen aquí.

`repertoire.execution.finish` was removed (issue #333) — the "Terminar" trigger is now the shell's generic `execution.action.finish`.

## Validation

No aplica — sin campos, sin formulario propio.
