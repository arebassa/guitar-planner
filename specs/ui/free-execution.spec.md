# FreeExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-free-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/free-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'free'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `free`. Sin contenido interactivo propio — el ejercicio se practica físicamente sin ninguna guía en pantalla (las instrucciones y el criterio de éxito ya los muestra `ExerciseExecutionShellComponent` por encima). Su única función es ofrecer un botón para indicar que el usuario ha terminado de practicar, lo que revela el formulario de Valoración/Notas en la carcasa. Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

## Inputs / Outputs

```ts
@Input({ required: true }) payload!: Record<string, unknown>   // sin usar — declarado por el contrato ExerciseExecutionComponent
@Input() bpm: number | null = null                              // sin usar
@Input() keybindings: ExecutionKeybindings | null = null         // sin usar
@Output() readonly completed = new EventEmitter<boolean | null>()
```

## State (interno)

Ninguno. El componente no tiene estado propio — no hay nada que practicar en pantalla, cargar, ni evaluar.

## Template

```
div.free-execution
  p-button
    [label]: 'free.execution.finish' | translate
    (onClick): onFinish()
```

## Interactions

- **onFinish()**: `this.completed.emit(null)`. `null` porque `free` no es autoevaluable — el criterio de éxito, si existe, lo confirma el usuario manualmente vía el widget compartido de la carcasa (`successCriteria`), no este componente.

## Layout

```
div.free-execution   // display: flex; align-items: center; justify-content: center; min-height: 200px; padding: 32px;
  p-button
```

Contenedor centrado vertical y horizontalmente, con padding generoso — no hay nada más que mostrar, así que el botón simplemente ocupa el espacio disponible sin quedar pegado a otros elementos de la carcasa.

## Responsive

Sin comportamiento especial — mismo layout centrado en móvil y escritorio. El `p-button` usa su tamaño por defecto (no `full width`) en ambos casos.

## Loading state

No aplica — no hay datos que cargar.

## Empty states

No aplica.

## CSS classes

```css
.free-execution {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  padding: 32px;
}
```

## i18n keys

| Key                     | Spanish  |
| ----------------------- | -------- |
| `free.execution.finish` | Terminar |

## Validation

No aplica — sin campos, sin formulario propio.
