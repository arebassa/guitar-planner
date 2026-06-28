# BulkGenerateDialogComponent

## Metadata

- **Type**: dialog (component)
- **Selector**: `app-bulk-generate-dialog`
- **File**: `frontend/src/app/infrastructure/practices/bulk-generate-dialog.component.ts`
- **Triggered from**: `app-calendar-page` — botón "Generar sesiones" del header

## Purpose

Dialog modal que genera Practices para un rango de fechas, filtrando opcionalmente por días de la semana, con uno o más slots de plantilla por día.

## Integración con calendar-page

El dialog actual inline de `calendar-page.component.ts` se extrae a este componente. El calendario lo instancia así:

```html
<app-bulk-generate-dialog [(visible)]="bulkDialogVisible" (generated)="onBulkGenerated()" />
```

`onBulkGenerated()` recarga el calendario: `await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])`.

La apertura del dialog (botón "Generar sesiones") sigue siendo responsabilidad de `calendar-page`:

```ts
openBulkDialog(): void {
  this.bulkDialogVisible = true
}
```

## Inputs / Outputs

```ts
visible = input.required<boolean>()
// Controla si el dialog está abierto. Wired desde el padre con [(visible)].

visibleChange = output<boolean>()
// Emitido al cerrar (Cancelar, aspa o tras generar correctamente).

generated = output<void>()
// Emitido tras generación exitosa para que el padre recargue el calendario.
```

## Local types

```ts
interface BulkSlot {
  templateId: string
  templateName: string // para mostrar en el botón picker
  label: string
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
// ISO weekday: 1 = lunes … 7 = domingo
// Conversión desde JS Date.getDay(): isoDay = day.getDay() === 0 ? 7 : day.getDay()
```

## State (interno)

- `dateFrom = signal<Date | null>(null)`
- `dateTo = signal<Date | null>(null)`
- `selectedWeekdays = signal<Set<number>>(new Set())` — ISO weekdays (1–7) activos; vacío = todos los días
- `slots = signal<BulkSlot[]>([{ templateId: '', templateName: '', label: '' }])`
- `pickerVisible = signal(false)` — controla `app-practice-template-picker`
- `activeSlotIndex = signal<number | null>(null)` — índice del slot que está seleccionando plantilla
- `saving = signal(false)`
- `matchingDates = computed<string[]>(...)` — fechas del rango que coinciden con `selectedWeekdays()`
- `weekdaysNoMatch = computed<boolean>(...)` — true cuando hay días seleccionados pero ninguno cae en el rango
- `canGenerate = computed<boolean>(...)` — true cuando hay rango válido, al menos un slot con templateId, y `matchingDates().length > 0`
- `readonly WEEKDAYS` — array constante definido arriba
- `practiceSvc = inject(PracticeService)`
- `messageService = inject(MessageService)`

## Template

```
p-dialog
  [visible]: visible()
  (visibleChange): onDialogVisibilityChange($event)
  [header]: 'calendar.bulk_generate.title' | translate
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '520px', maxWidth: '95vw' }

  // ── Rango de fechas ────────────────────────────────────────────────
  div.dialog-field
    label → 'calendar.bulk_generate.from' | translate
    p-datepicker
      [ngModel]: dateFrom()
      (ngModelChange): dateFrom.set($event)
      dateFormat="yy-mm-dd"
      [showIcon]: true
      appendTo="body"
      style="width: 100%"

  div.dialog-field
    label → 'calendar.bulk_generate.to' | translate
    p-datepicker
      [ngModel]: dateTo()
      (ngModelChange): dateTo.set($event)
      dateFormat="yy-mm-dd"
      [showIcon]: true
      appendTo="body"
      style="width: 100%"

  // ── Días de la semana ──────────────────────────────────────────────
  div.weekday-section
    div.weekday-filter
      @for day of WEEKDAYS; track day.iso
        button.weekday-chip type="button"
          [class.weekday-chip--active]: selectedWeekdays().has(day.iso)
          (click): toggleWeekday(day.iso)
          → day.key | translate

    @if weekdaysNoMatch()
      p-message severity="warn" styleClass="weekday-warning"
        [text]: 'calendar.bulk_generate.no_matching_days' | translate

  // ── Slots ──────────────────────────────────────────────────────────
  div.slots-section
    div.slots-label → 'calendar.bulk_generate.slots' | translate

    @for (slot of slots(); track $index; let i = $index)
      div.slot-row
        button.template-picker-btn type="button"
          [class.template-picker-btn--empty]: !slot.templateId
          (click): openPicker(i)

          span.template-picker-btn__text
            → slot.templateId
                ? slot.templateName
                : ('practice_template.picker.choose' | translate)
          i class="pi pi-search template-picker-btn__icon"

        input pInputText
          [ngModel]: slot.label
          (ngModelChange): updateSlotLabel(i, $event)
          [placeholder]: 'calendar.schedule_dialog.label_placeholder' | translate
          class="slot-label-input"

        @if slots().length > 1
          p-button [text] severity="danger" icon="pi pi-times"
            [attr.aria-label]: 'action.remove' | translate
            (onClick): removeSlot(i)

    div.add-slot-row
      p-button [text] icon="pi pi-plus" size="small"
        [label]: 'calendar.bulk_generate.add_slot' | translate
        (onClick): addSlot()

  // ── Practice template picker ───────────────────────────────────────
  app-practice-template-picker
    [(visible)]: pickerVisible
    (selected): onTemplateSelected($event)

  // ── Footer ─────────────────────────────────────────────────────────
  ng-template #footer
    p-button [text] severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): close()
    p-button
      [label]: 'calendar.bulk_generate.generate' | translate
      [disabled]: !canGenerate()
      [loading]: saving()
      (onClick): onSave()
```

## Interactions

- **matchingDates** (computed):
  Si `!dateFrom() || !dateTo()` → `[]`.
  Itera día a día de `dateFrom()` a `dateTo()` (inclusive).
  Para cada día, calcula `isoDay = date.getDay() === 0 ? 7 : date.getDay()`.
  Si `selectedWeekdays().size === 0` → incluye siempre. Si no → incluye solo si `selectedWeekdays().has(isoDay)`.
  Devuelve array de strings `'YYYY-MM-DD'`.

- **weekdaysNoMatch** (computed):
  `selectedWeekdays().size > 0 && dateFrom() !== null && dateTo() !== null && matchingDates().length === 0`.

- **canGenerate** (computed):
  `dateFrom() !== null && dateTo() !== null && matchingDates().length > 0 && slots().some(s => s.templateId !== '')`.

- **toggleWeekday(iso: number)**:
  Crea un nuevo `Set` desde `selectedWeekdays()`.
  Si contiene `iso` → borra. Si no → añade.
  `selectedWeekdays.set(newSet)`.

- **openPicker(i: number)**:
  `activeSlotIndex.set(i)`. `pickerVisible.set(true)`.

- **onTemplateSelected(template: PracticeTemplate)**:
  `const idx = activeSlotIndex(); if (idx === null) return`.
  `slots.update(list => list.map((s, i) => i === idx ? { ...s, templateId: template.id, templateName: template.name } : s))`.
  `activeSlotIndex.set(null)`.

- **updateSlotLabel(i: number, value: string)**:
  `slots.update(list => list.map((s, idx) => idx === i ? { ...s, label: value } : s))`.

- **addSlot()**:
  `slots.update(list => [...list, { templateId: '', templateName: '', label: '' }])`.

- **removeSlot(i: number)**:
  Guard: `if (slots().length <= 1) return`.
  `slots.update(list => list.filter((_, idx) => idx !== i))`.

- **onSave()**:
  Guard: `if (!canGenerate()) return`.
  `saving.set(true)`.
  `const validSlots = slots().filter(s => s.templateId !== '')`.
  `const apiSlots = matchingDates().flatMap(date => validSlots.map(s => ({ date, templateId: s.templateId, label: s.label || null })))`.
  `await practiceSvc.bulkGenerate(apiSlots)`.
  `generated.emit()`. Llama `close()`.
  En error: `messageService.add({ severity: 'error', summary: ..., detail: 'calendar.bulk_generate.error' | translate })`. `saving.set(false)`.

- **close()**:
  `dateFrom.set(null)`. `dateTo.set(null)`. `selectedWeekdays.set(new Set())`.
  `slots.set([{ templateId: '', templateName: '', label: '' }])`.
  `activeSlotIndex.set(null)`. `pickerVisible.set(false)`.
  `visibleChange.emit(false)`.

- **onDialogVisibilityChange(value: boolean)**:
  Si `value === false` → llama `close()`. Si `true` → `visibleChange.emit(true)`.

## Layout

Dialog ancho `520px` en escritorio, `95vw` en móvil. Modal. No arrastrable.

```
┌──────────────────────────────────┐
│ Generar sesiones            [✕]  │
├──────────────────────────────────┤
│ Desde          [📅 picker      ] │
│ Hasta          [📅 picker      ] │
│                                  │
│ [Lu] [Ma] [Mi] [Ju] [Vi] [Sa] [Do] │
│ ⚠ Ningún día coincide (si aplica)│
│                                  │
│ Slots                            │
│ [Plantilla…🔍] [etiqueta ] [✕]  │
│ [Plantilla…🔍] [etiqueta ] [✕]  │
│ + Añadir slot                    │
├──────────────────────────────────┤
│              [Cancelar] [Generar]│
└──────────────────────────────────┘
```

### Campos de fecha

`.dialog-field`: `display: flex; flex-direction: column; gap: 6px`. `label`: `font-size: var(--text-sm); color: var(--text-color-secondary)`.

### Filtro de días

`.weekday-section`: `display: flex; flex-direction: column; gap: 8px`.

`.weekday-filter`: `display: flex; gap: 6px; flex-wrap: wrap`.

Cada `.weekday-chip`: chip cuadrado (~36px mínimo), texto abreviado de 2 letras. Estado activo con borde y fondo primario.

`.weekday-warning`: margin-top `0` (el gap del padre se encarga del espacio).

### Slots

`.slots-section`: `display: flex; flex-direction: column; gap: 8px`.

`.slots-label`: `font-size: var(--text-sm); font-weight: 600; color: var(--text-color-secondary)`.

`.slot-row`: `display: flex; align-items: center; gap: 8px`.

`.template-picker-btn`: `flex: 1; min-width: 0` — botón estilizado como campo de selección (borde, fondo `surface-ground`, cursor pointer). Cuando vacío (`.template-picker-btn--empty`), texto en `text-color-secondary`.

`.template-picker-btn__text`: `flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`.

`.template-picker-btn__icon`: `color: var(--text-color-secondary); font-size: 12px; flex-shrink: 0`.

`.slot-label-input`: `width: 110px; flex-shrink: 0`.

`.add-slot-row`: `margin-top: 0` (el gap del padre lo gestiona).

## Responsive

| Elemento            | Móvil (< 480px)         | Escritorio (≥ 480px) |
| ------------------- | ----------------------- | -------------------- |
| Ancho del dialog    | `95vw`                  | `520px`              |
| `.weekday-filter`   | wrap en 2 filas         | fila única           |
| `.slot-row`         | `flex-wrap: wrap`       | fila sin wrap        |
| `.slot-label-input` | `width: 100%`           | `width: 110px`       |
| Footer buttons      | columna, ancho completo | fila, ancho auto     |

## CSS classes (component-scoped)

```css
.dialog-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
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

.slots-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.slots-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
}

.slot-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.template-picker-btn {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-family: inherit;
  font-size: var(--text-base);
  cursor: pointer;
  transition: border-color 0.15s;
}

.template-picker-btn:hover {
  border-color: var(--primary-color);
}

.template-picker-btn--empty .template-picker-btn__text {
  color: var(--text-color-secondary);
}

.template-picker-btn__text {
  flex: 1;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-picker-btn__icon {
  color: var(--text-color-secondary);
  font-size: 12px;
  flex-shrink: 0;
}

.slot-label-input {
  width: 110px;
  flex-shrink: 0;
}

@media (max-width: 479px) {
  .slot-row {
    flex-wrap: wrap;
  }

  .slot-label-input {
    width: 100%;
  }
}
```

## i18n keys

| Key                                          | Spanish                                                  |
| -------------------------------------------- | -------------------------------------------------------- |
| `calendar.bulk_generate.title`               | Generar sesiones                                         |
| `calendar.bulk_generate.from`                | Desde                                                    |
| `calendar.bulk_generate.to`                  | Hasta                                                    |
| `calendar.bulk_generate.no_matching_days`    | Ningún día del rango coincide con los días seleccionados |
| `calendar.bulk_generate.slots`               | Sesiones por día                                         |
| `calendar.bulk_generate.add_slot`            | + Añadir sesión                                          |
| `calendar.bulk_generate.generate`            | Generar                                                  |
| `calendar.bulk_generate.error`               | Error al generar las sesiones                            |
| `calendar.weekday.mon`                       | Lu                                                       |
| `calendar.weekday.tue`                       | Ma                                                       |
| `calendar.weekday.wed`                       | Mi                                                       |
| `calendar.weekday.thu`                       | Ju                                                       |
| `calendar.weekday.fri`                       | Vi                                                       |
| `calendar.weekday.sat`                       | Sa                                                       |
| `calendar.weekday.sun`                       | Do                                                       |
| `practice_template.picker.choose`            | Seleccionar plantilla...                                 |
| `calendar.schedule_dialog.label_placeholder` | Etiqueta (opcional)                                      |
| `action.cancel`                              | Cancelar                                                 |
| `action.remove`                              | Eliminar                                                 |
