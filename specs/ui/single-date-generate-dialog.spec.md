# SingleDateGenerateDialogComponent

## Metadata

- **Type**: dialog (component)
- **Selector**: `app-single-date-generate-dialog`
- **File**: `frontend/src/app/infrastructure/practices/single-date-generate-dialog.component.ts`
- **Triggered from**: `app-calendar-page` — clic en cualquier celda del calendario (vacía o con prácticas)

## Purpose

Dialog modal simplificado para generar Practices en una fecha concreta ya determinada. Sin rango de fechas ni selector de días de la semana — solo slots de plantilla + etiqueta para esa fecha.

## Integración con calendar-page

```html
<app-single-date-generate-dialog
  [(visible)]="singleDateDialogVisible"
  [date]="singleDateTarget()"
  (generated)="onBulkGenerated()"
/>
```

El calendario gestiona:

```ts
singleDateTarget = signal<string | null>(null) // 'YYYY-MM-DD'
singleDateDialogVisible = false

onDayCellClick(day: CalendarDay, event: MouseEvent): void {
  const target = event.target as HTMLElement
  if (target.classList.contains('practice-chip')) return
  this.singleDateTarget.set(day.date) // 'YYYY-MM-DD'
  this.singleDateDialogVisible = true
}
```

`onBulkGenerated()` recarga el calendario: `await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])`.

El comportamiento anterior (solo abrir en celdas vacías) se elimina: ahora el clic abre el dialog en cualquier celda, vacía o no.

## Inputs / Outputs

```ts
visible = input.required<boolean>()
// Controla si el dialog está abierto.

visibleChange = output<boolean>()
// Emitido al cerrar (Cancelar, aspa o tras generar correctamente).

date = input.required<string | null>()
// Fecha objetivo en formato 'YYYY-MM-DD'. Proporcionada por el padre al abrir.

generated = output<void>()
// Emitido tras generación exitosa para que el padre recargue el calendario.
```

## Local types

```ts
interface SingleSlot {
  templateId: string
  templateName: string
  label: string
}
```

## State (interno)

- `slots = signal<SingleSlot[]>([{ templateId: '', templateName: '', label: '' }])`
- `pickerVisible = signal(false)` — controla `app-practice-template-picker`
- `activeSlotIndex = signal<number | null>(null)`
- `saving = signal(false)`
- `canGenerate = computed<boolean>(...)` — true cuando `date()` no es null y al menos un slot tiene `templateId`
- `formattedDate = computed<string>(...)` — fecha en formato legible para el header
- `practiceSvc = inject(PracticeService)`
- `messageService = inject(MessageService)`

## Template

```
p-dialog
  [visible]: visible()
  (visibleChange): onDialogVisibilityChange($event)
  [header]: 'calendar.single_generate.title' | translate: { date: formattedDate() }
  [modal]: true
  [closable]: true
  [draggable]: false
  [style]: { width: '440px', maxWidth: '95vw' }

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
      [label]: 'calendar.single_generate.generate' | translate
      [disabled]: !canGenerate()
      [loading]: saving()
      (onClick): onSave()
```

## Interactions

- **formattedDate** (computed):
  Si `date()` es null → `''`.
  `new Date(date()! + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })`.
  Ejemplo: `"lunes, 23 de junio"`.

- **canGenerate** (computed):
  `date() !== null && slots().some(s => s.templateId !== '')`.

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
  `const apiSlots = validSlots.map(s => ({ date: date()!, templateId: s.templateId, label: s.label || null }))`.
  `await practiceSvc.bulkGenerate(apiSlots)`.
  `generated.emit()`. Llama `close()`.
  En error: `messageService.add({ severity: 'error', summary: ..., detail: 'calendar.bulk_generate.error' | translate })`. `saving.set(false)`.

- **close()**:
  `slots.set([{ templateId: '', templateName: '', label: '' }])`.
  `activeSlotIndex.set(null)`. `pickerVisible.set(false)`.
  `visibleChange.emit(false)`.

- **onDialogVisibilityChange(value: boolean)**:
  Si `value === false` → llama `close()`. Si `true` → `visibleChange.emit(true)`.

## Layout

Dialog ancho `440px` en escritorio, `95vw` en móvil. Modal. No arrastrable.

La fecha aparece en el header del dialog, no como campo editable dentro del contenido.

```
┌──────────────────────────────────────────┐
│ lunes, 23 de junio                  [✕]  │
├──────────────────────────────────────────┤
│ Sesiones por día                         │
│ [Plantilla…🔍] [etiqueta ]  [✕]         │
│ [Plantilla…🔍] [etiqueta ]  [✕]         │
│ + Añadir sesión                          │
├──────────────────────────────────────────┤
│                     [Cancelar] [Generar] │
└──────────────────────────────────────────┘
```

### Slots

Igual que en `bulk-generate-dialog`:

`.slots-section`: `display: flex; flex-direction: column; gap: 8px`.

`.slots-label`: `font-size: var(--text-sm); font-weight: 600; color: var(--text-color-secondary)`.

`.slot-row`: `display: flex; align-items: center; gap: 8px`.

`.template-picker-btn`: `flex: 1; min-width: 0` — mismo estilo que en bulk-generate-dialog.

`.slot-label-input`: `width: 110px; flex-shrink: 0`.

## Responsive

| Elemento            | Móvil (< 480px)         | Escritorio (≥ 480px) |
| ------------------- | ----------------------- | -------------------- |
| Ancho del dialog    | `95vw`                  | `440px`              |
| `.slot-row`         | `flex-wrap: wrap`       | fila sin wrap        |
| `.slot-label-input` | `width: 100%`           | `width: 110px`       |
| Footer buttons      | columna, ancho completo | fila, ancho auto     |

## CSS classes (component-scoped)

```css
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

| Key                                          | Spanish                       |
| -------------------------------------------- | ----------------------------- |
| `calendar.single_generate.title`             | {{ date }}                    |
| `calendar.single_generate.generate`          | Generar                       |
| `calendar.bulk_generate.slots`               | Sesiones por día              |
| `calendar.bulk_generate.add_slot`            | + Añadir sesión               |
| `calendar.bulk_generate.error`               | Error al generar las sesiones |
| `practice_template.picker.choose`            | Seleccionar plantilla...      |
| `calendar.schedule_dialog.label_placeholder` | Etiqueta (opcional)           |
| `action.cancel`                              | Cancelar                      |
| `action.remove`                              | Eliminar                      |
