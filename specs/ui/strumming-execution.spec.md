# StrummingExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-strumming-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/strumming-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'strumming'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `strumming`. Muestra el diagrama del patrón de rasgueo (autosuficiente — carga su propio `StrummingPattern` a partir del payload) y ofrece un botón para indicar que el usuario ha terminado de practicar, lo que revela el formulario de Valoración/Notas en la carcasa. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>
@Input() bpm: number | null = null                              // sin usar
@Input() keybindings: ExecutionKeybindings | null = null         // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State (interno)

```ts
strummingPattern = signal<StrummingPattern | null>(null)
loadError = signal(false)
strummingSvc = inject(StrummingPatternService)
```

Payload tiene dos formas posibles:

- **Copia congelada** (issue #546, ADR-0076): si `payload.strummingPattern` existe, usarlo tal cual, sin llamada a red. Tiene prioridad sobre los casos siguientes.
- **v2** (referencia a biblioteca): `{ version: 2, strummingPatternId: string, ... }` → cargar vía `strummingSvc.getById(payload.strummingPatternId)`.
- **v1** (patrón embebido): `{ timeSignature, subdivision, bars, generationMode, pattern, randomConstraints }` (sin `version`, o con `pattern` como array) → adaptar inline a `StrummingPattern` sin llamada a servicio, igual que `adaptEmbeddedStrumming()` hacía en `practice-execution-page.component.ts`:
  ```ts
  {
    id: '',
    name: '',
    timeSignature: payload.timeSignature ?? '4/4',
    subdivision: payload.subdivision ?? 'eighth',
    bars: payload.bars ?? 1,
    generationMode: payload.generationMode ?? 'fixed',
    pattern: payload.pattern ?? [],
    randomConstraints: payload.randomConstraints ?? null,
    createdAt: '',
    updatedAt: '',
  }
  ```

## Template

```
div.strumming-execution
  @if strummingPattern()
    app-strumming-pattern-diagram
      [pattern]: strummingPattern()!
      [showLegend]: true
  @if loadError()
    p-message severity="error"
      → 'strumming.execution.load_error' | translate
```

> **Corrección (issue #333, ADR-0044)**: el `div.strumming-execution__footer` con el botón "Terminar" se eliminó — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar" para todos los tipos.
>
> **Corrección (issue #386, ADR-0049)**: implementa `start(): void` como no-op — la carga del patrón (`ngOnInit`) no es sensible al tiempo y sigue ocurriendo de inmediato; no hay ningún timer propio que arrancar.

## Interactions

- **ngOnInit()**: lee `payload`. Si trae `strummingPattern`, lo muestra y termina. Si no, y si `payload.version === 2` y `payload.strummingPatternId` es string, llama `strummingSvc.getById(id)`; en caso de error, `loadError.set(true)`. Si no, y `payload.pattern` es un array, adapta el patrón embebido inline (sin llamada a red). Si no encaja ninguno de los dos casos, `loadError.set(true)`.
- **finish()**: `this.completed.emit(null)`. `null` porque `strumming` no es autoevaluable — el criterio de éxito, si existe, lo confirma el usuario manualmente vía el widget compartido de la carcasa. Llamado por el botón "Terminar" del shell compartido.

## Layout

```
div.strumming-execution        // display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 32px;
  app-strumming-pattern-diagram
  p-message
```

## Responsive

Sin comportamiento especial — el diagrama ya es responsive por sí mismo (`app-strumming-pattern-diagram`); el botón mantiene su tamaño por defecto en ambos breakpoints.

## Loading state

Mientras `strummingPattern()` es `null` y `loadError()` es `false` (carga v2 en curso), no se muestra nada — no hay skeleton dedicado, coherente con lo que ya hacía la página antes de esta migración. El botón "Terminar" del shell sigue disponible en todo momento.

## Empty states

Si `loadError()` es `true`, se muestra el mensaje de error en vez del diagrama; el botón "Terminar" del shell sigue disponible.

## CSS classes

```css
.strumming-execution {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 32px;
}
```

## i18n keys

| Key                              | Spanish                                |
| -------------------------------- | -------------------------------------- |
| `strumming.execution.load_error` | No se pudo cargar el patrón de rasgueo |

`strumming.execution.finish` was removed (issue #333) — the "Terminar" trigger is now the shell's generic `execution.action.finish`.

## Validation

No aplica — sin campos, sin formulario propio.
