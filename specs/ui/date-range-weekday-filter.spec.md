# DateRangeWeekdayFilterComponent

## Metadata

- **Type**: component
- **Selector**: `app-date-range-weekday-filter`
- **File**: `frontend/src/app/infrastructure/shared/date-range-weekday-filter.component.ts`
- **Used by**: `app-bulk-generate-dialog`, `app-bulk-discard-dialog`

## Purpose

Componente reutilizable que encapsula el selector de rango de fechas y los chips de día de la semana. No es un diálogo — se embebe dentro de otros componentes. Emite un único output `filterChange` con el estado completo del filtro cada vez que cualquier valor cambia. Se resetea automáticamente cuando el input `visible` pasa a `false`.

## Local types

```ts
export interface DateRangeWeekdayFilter {
  from: Date | null
  to: Date | null
  weekdays: Set<number> // ISO 1–7; vacío = todos los días
  matchingDates: string[] // 'YYYY-MM-DD', ya filtradas por weekday
}

const WEEKDAYS = [
  { iso: 1, key: 'calendar.weekday.mon' },
  { iso: 2, key: 'calendar.weekday.tue' },
  { iso: 3, key: 'calendar.weekday.wed' },
  { iso: 4, key: 'calendar.weekday.thu' },
  { iso: 5, key: 'calendar.weekday.fri' },
  { iso: 6, key: 'calendar.weekday.sat' },
  { iso: 7, key: 'calendar.weekday.sun' },
] as const
```

## Inputs / Outputs

```ts
visible = input<boolean>(false)
// Cuando pasa de true a false, el componente se resetea automáticamente.
// El padre lo conecta al mismo signal que controla su diálogo padre.

filterChange = output<DateRangeWeekdayFilter>()
// Emitido en cada cambio de dateFrom, dateTo o selectedWeekdays.
```

## State (interno)

- `dateFrom = signal<Date | null>(null)`
- `dateTo = signal<Date | null>(null)`
- `selectedWeekdays = signal<Set<number>>(new Set())`
- `matchingDates = computed<string[]>(...)` — itera días entre `dateFrom()` y `dateTo()`, filtra por `selectedWeekdays()`; vacío si alguna fecha es null
- `weekdaysNoMatch = computed<boolean>(...)` — `true` cuando `selectedWeekdays().size > 0 && dateFrom() !== null && dateTo() !== null && matchingDates().length === 0`

El `effect()` se declara en el constructor:

```ts
effect(() => {
  if (!this.visible()) this.reset()
})
```

## Template

```
div.date-range-weekday-filter

  // ── Rango de fechas ───────────────────────────────────────────────
  div.date-range-row

    div.dialog-field
      label → 'calendar.bulk_generate.from' | translate
      p-datepicker
        [ngModel]: dateFrom()
        (ngModelChange): onFromChange($event)
        dateFormat: 'yy-mm-dd'
        [showIcon]: true
        appendTo: 'body'
        style: 'width: 100%'

    div.dialog-field
      label → 'calendar.bulk_generate.to' | translate
      p-datepicker
        [ngModel]: dateTo()
        (ngModelChange): onToChange($event)
        dateFormat: 'yy-mm-dd'
        [showIcon]: true
        appendTo: 'body'
        style: 'width: 100%'

  // ── Chips de día de la semana ──────────────────────────────────────
  div.weekday-section

    div.weekday-filter
      @for day of WEEKDAYS; track day.iso
        button.weekday-chip type="button"
          [class.weekday-chip--active]: selectedWeekdays().has(day.iso)
          (click): toggleWeekday(day.iso)
          → day.key | translate

    @if weekdaysNoMatch()
      p-message severity="warn"
        [text]: 'calendar.bulk_generate.no_matching_days' | translate
```

## Interactions

- **onFromChange(date: Date | null)**:
  `dateFrom.set(date)`. Llama `emitFilter()`.

- **onToChange(date: Date | null)**:
  `dateTo.set(date)`. Llama `emitFilter()`.

- **toggleWeekday(iso: number)**:

  ```ts
  selectedWeekdays.update((s) => {
    const next = new Set(s)
    next.has(iso) ? next.delete(iso) : next.add(iso)
    return next
  })
  ```

  Llama `emitFilter()`.

- **emitFilter()**:

  ```ts
  filterChange.emit({
    from: dateFrom(),
    to: dateTo(),
    weekdays: selectedWeekdays(),
    matchingDates: matchingDates(),
  })
  ```

- **reset()**:

  ```ts
  dateFrom.set(null)
  dateTo.set(null)
  selectedWeekdays.set(new Set())
  ```

  No emite `filterChange`.

- **matchingDates** (computed):
  ```ts
  const from = dateFrom()
  const to = dateTo()
  if (!from || !to) return []
  const result: string[] = []
  const cur = new Date(from)
  cur.setHours(0, 0, 0, 0)
  const end = new Date(to)
  end.setHours(23, 59, 59, 999)
  while (cur <= end) {
    const isoDay = cur.getDay() === 0 ? 7 : cur.getDay()
    if (selectedWeekdays().size === 0 || selectedWeekdays().has(isoDay))
      result.push(cur.toISOString().split('T')[0])
    cur.setDate(cur.getDate() + 1)
  }
  return result
  ```

## Layout

El componente no tiene padding propio — el padre define el espaciado exterior.

`.date-range-weekday-filter`: `display: flex; flex-direction: column; gap: 16px`.

`.date-range-row`: dos columnas en escritorio (`display: flex; gap: 12px`). Cada `.dialog-field` tiene `flex: 1` para ocupar la mitad del ancho. En móvil (< 480px): `flex-direction: column`.

`.weekday-section`: columna con `gap: 8px`.

`.weekday-filter`: fila con `flex-wrap: wrap; gap: 6px`.

```
┌─────────────────────────────────────────────┐
│ Desde           │ Hasta                      │
│ [📅 2026-06-01] │ [📅 2026-06-30]           │
│─────────────────────────────────────────────│
│ [Lu] [Ma] [Mi] [Ju] [Vi] [Sa] [Do]         │
└─────────────────────────────────────────────┘
```

## Responsive

| Elemento          | Móvil (< 480px)          | Escritorio (≥ 480px) |
| ----------------- | ------------------------ | -------------------- |
| `.date-range-row` | `flex-direction: column` | fila, 2 columnas     |
| `.dialog-field`   | `width: 100%`            | `flex: 1`            |
| `.weekday-filter` | wrap en 2 filas          | fila única           |

## CSS classes (component-scoped)

```css
.date-range-weekday-filter {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.date-range-row {
  display: flex;
  gap: 12px;
}

.dialog-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.dialog-field label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
}

.weekday-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.weekday-filter {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.weekday-chip {
  min-width: 36px;
  padding: 4px 10px;
  border-radius: 16px;
  border: 1px solid var(--surface-border);
  background: var(--surface-ground);
  color: var(--text-color-secondary);
  font-size: var(--text-sm);
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}

.weekday-chip:hover:not(.weekday-chip--active) {
  border-color: var(--primary-color);
  color: var(--text-color);
}

.weekday-chip--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 15%, transparent);
  color: var(--primary-color);
  font-weight: 600;
}

@media (max-width: 479px) {
  .date-range-row {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                       | Spanish                                                  |
| ----------------------------------------- | -------------------------------------------------------- |
| `calendar.bulk_generate.from`             | Desde                                                    |
| `calendar.bulk_generate.to`               | Hasta                                                    |
| `calendar.weekday.mon`                    | Lu                                                       |
| `calendar.weekday.tue`                    | Ma                                                       |
| `calendar.weekday.wed`                    | Mi                                                       |
| `calendar.weekday.thu`                    | Ju                                                       |
| `calendar.weekday.fri`                    | Vi                                                       |
| `calendar.weekday.sat`                    | Sa                                                       |
| `calendar.weekday.sun`                    | Do                                                       |
| `calendar.bulk_generate.no_matching_days` | Ningún día del rango coincide con los días seleccionados |
