# CriteriaListExecutionComponent

## Metadata

- **Type**: component (ejecución de criterio)
- **Selector**: `app-criteria-list-execution`
- **File**: `frontend/src/app/infrastructure/shared/criteria-list-execution.component.ts`
- **Usado desde**: `practice-execution-page` en el `@case 'checklist'` del bloque de criterio de éxito (Section 3)

## Purpose

Muestra la lista de criterios de un tipo `checklist` durante la ejecución: checkboxes individuales que el usuario puede marcar libremente, seguidos de botones "Lo conseguí / No lo conseguí" para emitir el veredicto global. Persiste el snapshot de cada ítem junto con su resultado.

## Inputs / Outputs

```ts
items = input.required<string[]>()
// Items del snapshot — texto de cada criterio en el momento de la generación de la práctica

result = output<{ checklistResults: { text: string; met: boolean }[]; criteriaMet: boolean }>()
// Emitido al pulsar "Lo conseguí" o "No lo conseguí"
```

## State (interno)

- `checks = signal<boolean[]>([])` — estado de cada checkbox; inicializado en `ngOnInit` a `items().map(() => false)`
- `phase = signal<'review' | 'done'>('review')`
- `lastCriteriaMet = signal<boolean | null>(null)` — guarda el veredicto del botón pulsado (para mostrar en fase 'done')

## Template

```
div.criteria-list-execution

  // Lista de ítems — siempre visible (interactiva en 'review', solo lectura en 'done')
  div.checklist-items
    @for (item, i) of items(); track i
      label.checklist-item
        [class.checklist-item--done]: phase() === 'done'
        p-checkbox
          [(ngModel)]: checksModel[i]
          [binary]: true
          [disabled]: phase() === 'done'
        span.checklist-item__text {{ item }}

  // FASE REVIEW — botones de veredicto
  @if phase() === 'review'
    div.criteria-actions
      p-button severity="danger" icon="pi pi-times"
        [label]: 'execution.criterion.checklist.not_met' | translate
        (onClick): emitResult(false)
      p-button severity="success" icon="pi pi-check"
        [label]: 'execution.criterion.checklist.met' | translate
        (onClick): emitResult(true)

  // FASE DONE — veredicto confirmado + opción de cambiar
  @if phase() === 'done'
    div.criteria-verdict
      p-tag
        @if lastCriteriaMet()
          [value]: 'execution.criterion.checklist.met' | translate
          severity="success"
        @else
          [value]: 'execution.criterion.checklist.not_met' | translate
          severity="danger"
      p-button [text] severity="secondary"
        [label]: 'execution.criterion.checklist.change' | translate
        (onClick): resetReview()
```

## Interactions

- **ngOnInit()**: `checks.set(items().map(() => false))`.

- **checksModel**: propiedad de acceso para `[(ngModel)]` en cada checkbox. Lee `checks()[i]` y escribe `checks.update(arr => { const next = [...arr]; next[i] = val; return next })`.

- **emitResult(met: boolean)**:

  ```ts
  const checklistResults = items().map((text, i) => ({ text, met: checks()[i] }))
  this.result.emit({ checklistResults, criteriaMet: met })
  this.lastCriteriaMet.set(met)
  this.phase.set('done')
  ```

- **resetReview()**: `phase.set('review')`. Los `checks` conservan su estado para que el usuario retome desde donde estaba. El padre recibirá un nuevo evento `result` si el usuario vuelve a pulsar un botón de veredicto — el padre sobreescribe el resultado anterior.

## Layout

```
┌────────────────────────────────────────────┐
│ ☐  Mantener el pulgar relajado             │
│ ☑  Cambios limpios                         │
│ ☐  Sin mirar las cuerdas                   │
├────────────────────────────────────────────┤
│  [✗ No lo conseguí]  [✓ Lo conseguí]       │   ← fase 'review'
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│ ☐  Mantener el pulgar relajado  (solo lect)│
│ ☑  Cambios limpios              (solo lect)│
│ ☐  Sin mirar las cuerdas        (solo lect)│
├────────────────────────────────────────────┤
│  [Lo conseguí ✓]  [Cambiar valoración]     │   ← fase 'done'
└────────────────────────────────────────────┘
```

`div.criteria-list-execution`: columna, `gap: 16px`.

`div.checklist-items`: columna, `gap: 8px`.

`label.checklist-item`: fila con `display: flex; align-items: flex-start; gap: 8px; cursor: pointer`. En fase 'done' (`checklist-item--done`): `cursor: default; opacity: 0.7`.

`div.criteria-actions` y `div.criteria-verdict`: fila centrada, `gap: 12px`.

## Responsive

| Elemento             | Móvil (< 480px)          | Escritorio (≥ 480px)  |
| -------------------- | ------------------------ | --------------------- |
| `.criteria-actions`  | `flex-direction: column` | `flex-direction: row` |
| `.criteria-verdict`  | `flex-direction: column` | `flex-direction: row` |
| Botones de veredicto | Ancho completo           | Ancho automático      |

## CSS classes

```css
.criteria-list-execution {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.checklist-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checklist-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
  font-size: var(--text-base);
  color: var(--text-color);
  line-height: 1.4;
}

.checklist-item--done {
  cursor: default;
  opacity: 0.7;
}

.checklist-item__text {
  flex: 1;
}

.criteria-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.criteria-verdict {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
}

@media (max-width: 479px) {
  .criteria-actions {
    flex-direction: column;
  }

  .criteria-verdict {
    flex-direction: column;
  }

  .criteria-actions :deep(.p-button),
  .criteria-verdict :deep(.p-button) {
    width: 100%;
    justify-content: center;
  }
}
```

## Accessibility

- Cada `label.checklist-item` envuelve el `p-checkbox` y el texto — el área de click abarca toda la fila.
- En fase 'done', los checkboxes tienen `[disabled]="true"` y el label tiene `cursor: default`.
- Los botones de veredicto tienen sus labels visibles — no necesitan `aria-label` adicional.

## Usage example

```html
<!-- En practice-execution-page, dentro del @switch de criterio: -->
@case 'checklist' app-criteria-list-execution
[items]="currentExercise()!.snapshotSuccessCriteria!.items" (result)="onChecklistResult($event)"
```

```typescript
// En practice-execution-page:
private checklistResults = signal<{ text: string; met: boolean }[] | null>(null)

onChecklistResult(event: { checklistResults: { text: string; met: boolean }[]; criteriaMet: boolean }): void {
  this.criteriaMet.set(event.criteriaMet)
  this.checklistResults.set(event.checklistResults)
}

// En registerExecution(), incluir en el payload:
checklistResults: this.checklistResults()
// Para tipos != 'checklist', pasar null
```

## i18n keys

| Key                                     | Spanish            |
| --------------------------------------- | ------------------ |
| `execution.criterion.checklist.met`     | Lo conseguí        |
| `execution.criterion.checklist.not_met` | No lo conseguí     |
| `execution.criterion.checklist.change`  | Cambiar valoración |
