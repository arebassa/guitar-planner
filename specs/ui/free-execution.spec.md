# FreeExecution

## Metadata

- **Type**: component (panel de ejecución dentro de `practice-execution-page`)
- **Selector**: `app-free-execution`
- **File**: `frontend/src/app/infrastructure/exercise-types/free-execution.component.ts`
- **Usado desde**: `practice-execution-page` cuando el ejercicio activo tiene `typeId === 'free'`, resuelto dinámicamente vía `ExerciseTypePlugin.executionComponent` (ver ADR-0042)

## Purpose

Componente de ejecución del tipo `free`. Sin contenido interactivo propio — el ejercicio se practica físicamente sin ninguna guía en pantalla (las instrucciones y el criterio de éxito ya los muestra `ExerciseExecutionShellComponent` por encima). Implementa `ExerciseExecutionComponent` (ver `frontend/src/app/domain/exercise-type.ts`).

> **Corrección (issue #333, ADR-0044)**: el botón "Terminar" que este componente renderizaba se eliminó — el shell ahora renderiza un botón "Terminar" genérico junto a "Saltar" para todos los tipos. El template del componente queda vacío (`template: \`\`\`\``); su única responsabilidad es implementar `finish(): void` para que el shell pueda invocarlo.
>
> **Corrección (issue #386, ADR-0049)**: implementa `start(): void` como no-op — no hay ningún timer/lógica propia que arrancar; el único efecto real de "Empezar" para este tipo es que el shell deja de bloquear el contador de duración del ejercicio.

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
(vacío — sin contenido propio, ver corrección de issue #333 más arriba)
```

## Interactions

- **finish()**: `this.completed.emit(null)`. `null` porque `free` no es autoevaluable — el criterio de éxito, si existe, lo confirma el usuario manualmente vía el widget compartido de la carcasa (`successCriteria`), no este componente. Llamado por el botón "Terminar" del shell compartido (ADR-0044).

## Layout

Sin layout propio — el componente no renderiza nada.

## Responsive

No aplica.

## Loading state

No aplica — no hay datos que cargar.

## Empty states

No aplica.

## CSS classes

Ninguna.

## i18n keys

Ninguna propia — usa la clave compartida `execution.action.finish` del shell (issue #333).

## Validation

No aplica — sin campos, sin formulario propio.
