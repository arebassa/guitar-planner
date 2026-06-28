# BulkDiscardDialogComponent

## Metadata

- **Type**: dialog (component)
- **Selector**: `app-bulk-discard-dialog`
- **File**: `frontend/src/app/infrastructure/practices/bulk-discard-dialog.component.ts`
- **Triggered from**: `app-calendar-page` — botón dedicado en la cabecera del calendario

## Purpose

Dialog modal para eliminar todas las Practices en estado `pending` cuya `scheduledDate` caiga dentro del rango de fechas seleccionado y, opcionalmente, en días de la semana concretos. Prácticas en cualquier otro estado (`in_progress`, `paused`, `completed`, `partially_completed`) no se ven afectadas.

## Integración con calendar-page

```html
<app-bulk-discard-dialog [(visible)]="discardDialogVisible" (discarded)="onBulkDiscarded()" />
```

Botón en la cabecera del calendario (junto al botón de generar):

```html
<p-button
  [text]="true"
  severity="danger"
  icon="pi pi-trash"
  [label]="'calendar.bulk_discard.btn' | translate"
  (onClick)="discardDialogVisible = true"
/>
```

`onBulkDiscarded()` recarga el calendario: `await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])`.

## Inputs / Outputs

```ts
visible = input.required<boolean>()
// Controla si el dialog está abierto.

visibleChange = output<boolean>()
// Emitido al cerrar (Cancelar, aspa o tras eliminar correctamente).

discarded = output<void>()
// Emitido tras eliminación exitosa para que el padre recargue el calendario.
```

## Local types

```ts
import type { DateRangeWeekdayFilter } from '../shared/date-range-weekday-filter.component'
```

## State (interno)

- `filter = signal<DateRangeWeekdayFilter>({ from: null, to: null, weekdays: new Set(), matchingDates: [] })`
- `pendingCount = signal<number | null>(null)` — null cuando no hay fechas completas o mientras carga
- `countLoading = signal(false)`
- `deleting = signal(false)`
- `canDiscard = computed<boolean>(...)` — `filter().from !== null && filter().to !== null && (pendingCount() ?? 0) > 0`
- `deleteLabel = computed<string>(...)` — ver sección Interactions
- `practiceService = inject(PracticeService)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

El contador se actualiza automáticamente mediante `toObservable(filter)` con `debounceTime(300)` y `switchMap` (RxJS interop). Ver sección Interactions.

## Template

```
p-dialog
  [visible]: visible()
  (visibleChange): onDialogVisibilityChange($event)
  [header]: 'calendar.bulk_discard.title' | translate
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '480px', maxWidth: '95vw' }

  div.discard-content

    // ── Filtro de fechas y días ────────────────────────────────────────
    app-date-range-weekday-filter
      [visible]: visible()
      (filterChange): onFilterChange($event)

    // ── Contador de prácticas afectadas ───────────────────────────────
    @if countLoading()
      div.count-skeleton
        p-skeleton height="40px" styleClass="w-full"

    @else if filter().from !== null && filter().to !== null
      @if pendingCount() === 0
        p-message severity="info"
          [text]: 'calendar.bulk_discard.count_zero' | translate
      @else if pendingCount() !== null
        p-message severity="warn"
          [text]: 'calendar.bulk_discard.count' | translate: { count: pendingCount() }

  // ── Footer ─────────────────────────────────────────────────────────
  ng-template #footer
    p-button [text] severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): close()
    p-button severity="danger"
      [label]: deleteLabel()
      [disabled]: !canDiscard()
      [loading]: deleting()
      (onClick): onDiscard()
```

## Interactions

- **onFilterChange(f: DateRangeWeekdayFilter)**:
  `filter.set(f)`.
  El observable derivado de `toObservable(filter)` gestiona el debounce y dispara `fetchCount()` automáticamente.

- **fetchCount()** (disparado por el observable interno, no directamente):
  Si `filter().from === null || filter().to === null` → `pendingCount.set(null); return`.
  `countLoading.set(true)`.

  ```ts
  const from = filter().from!.toISOString().split('T')[0]
  const to = filter().to!.toISOString().split('T')[0]
  const weekdays = [...filter().weekdays]
  const { count } = await practiceService.countPendingByRange(from, to, weekdays)
  pendingCount.set(count)
  countLoading.set(false)
  ```

  En error: `countLoading.set(false); pendingCount.set(null)`.

- **Observable de debounce** (declarado en el constructor o como class field):

  ```ts
  toObservable(this.filter)
    .pipe(
      debounceTime(300),
      switchMap(() => from(this.fetchCount()).pipe(catchError(() => of(null)))),
    )
    .subscribe()
  ```

  Requiere `DestroyRef` + `takeUntilDestroyed()` para limpieza automática.

- **deleteLabel** (computed):

  ```ts
  computed(() => {
    const count = pendingCount()
    if (!count) return t.instant('calendar.bulk_discard.discard_btn_empty')
    return t.instant('calendar.bulk_discard.discard_btn', { count })
  })
  ```

- **canDiscard** (computed):
  `filter().from !== null && filter().to !== null && (pendingCount() ?? 0) > 0`.

- **onDiscard()**:
  Guard: `if (!canDiscard()) return`.
  `deleting.set(true)`.

  ```ts
  const from = filter().from!.toISOString().split('T')[0]
  const to = filter().to!.toISOString().split('T')[0]
  const weekdays = [...filter().weekdays]
  await practiceService.discardPendingByRange(from, to, weekdays)
  ```

  En éxito: `discarded.emit()`. Llama `close()`.
  En error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('calendar.bulk_discard.error') })`. `deleting.set(false)`.

- **close()**:
  `filter.set({ from: null, to: null, weekdays: new Set(), matchingDates: [] })`.
  `pendingCount.set(null)`.
  `deleting.set(false)`.
  `visibleChange.emit(false)`.

- **onDialogVisibilityChange(value: boolean)**:
  Si `value === false` → llama `close()`. Si `true` → `visibleChange.emit(true)`.

## Nuevos métodos en PracticeService

```ts
countPendingByRange(from: string, to: string, weekdays: number[]): Promise<{ count: number }> {
  const params = new URLSearchParams({ from, to })
  if (weekdays.length) params.set('weekdays', weekdays.join(','))
  return firstValueFrom(this.http.get<{ count: number }>(`/practices/pending/count?${params}`))
}

discardPendingByRange(from: string, to: string, weekdays: number[]): Promise<void> {
  const params = new URLSearchParams({ from, to })
  if (weekdays.length) params.set('weekdays', weekdays.join(','))
  return firstValueFrom(this.http.delete<void>(`/practices/pending?${params}`))
}
```

## Layout

Dialog ancho `480px` en escritorio, `95vw` en móvil. Modal. No arrastrable.

`.discard-content`: `display: flex; flex-direction: column; gap: 16px`.

```
┌──────────────────────────────────────────────────┐
│ Eliminar sesiones planificadas              [✕]  │
├──────────────────────────────────────────────────┤
│ Desde             │ Hasta                        │
│ [📅 2026-06-01]   │ [📅 2026-06-30]             │
│──────────────────────────────────────────────────│
│ [Lu] [Ma] [Mi] [Ju] [Vi] [Sa] [Do]              │
│──────────────────────────────────────────────────│
│ ⚠ Se eliminarán 5 prácticas pendientes           │
├──────────────────────────────────────────────────┤
│                    [Cancelar] [Eliminar 5 prácticas] │
└──────────────────────────────────────────────────┘
```

## Responsive

| Elemento         | Móvil (< 480px)          | Escritorio (≥ 480px) |
| ---------------- | ------------------------ | -------------------- |
| Ancho del dialog | `95vw`                   | `480px`              |
| Date range row   | columna (via child spec) | fila, 2 columnas     |
| Footer buttons   | columna, ancho completo  | fila, ancho auto     |

## Loading state

Mientras el contador se carga (debounce en progreso o petición en vuelo): `p-skeleton height="40px" styleClass="w-full"` ocupa el espacio del mensaje de conteo.

## CSS classes (component-scoped)

```css
.discard-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.count-skeleton {
  width: 100%;
}
```

## i18n keys

| Key                                       | Spanish                                      |
| ----------------------------------------- | -------------------------------------------- |
| `calendar.bulk_discard.btn`               | Limpiar rango                                |
| `calendar.bulk_discard.title`             | Eliminar sesiones planificadas               |
| `calendar.bulk_discard.count`             | Se eliminarán {{count}} prácticas pendientes |
| `calendar.bulk_discard.count_zero`        | No hay prácticas pendientes en este rango    |
| `calendar.bulk_discard.discard_btn`       | Eliminar {{count}} prácticas                 |
| `calendar.bulk_discard.discard_btn_empty` | Eliminar                                     |
| `calendar.bulk_discard.error`             | Error al eliminar las sesiones               |
| `action.cancel`                           | Cancelar                                     |
