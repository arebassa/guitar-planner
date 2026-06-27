# FretboardNotesExerciseForm

## Metadata

- **Type**: component (sección dentro del formulario de ejercicio)
- **Selector**: `app-fretboard-notes-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercise-types/fretboard-notes-exercise-form.component.ts`
- **Usado desde**: formulario de creación/edición de ejercicio cuando `exercise.typeId === 'fretboard_notes'`

## Purpose

Sección de configuración específica del tipo `fretboard_notes`. Permite seleccionar un FretboardDrill de la biblioteca (o crearlo inline) que será referenciado desde el payload del ejercicio.

## Inputs / Outputs

```ts
@Input() payload: FretboardNotesPayload | null = null   // null en creación
@Output() payloadChange = new EventEmitter<FretboardNotesPayload>()

interface FretboardNotesPayload {
  version: 1
  fretboardDrillId: string
}
```

## State (interno)

- `selectedDrill = signal<FretboardDrillSummary | null>(null)` — drill seleccionado actualmente
- `allDrills = signal<FretboardDrillSummary[]>([])` — drills disponibles para el selector
- `loading = signal(false)`
- `showInlineCreateDialog = signal(false)` — controla la creación inline
- `fretboardDrillService = inject(FretboardDrillService)`
- `router = inject(Router)`
- `t = inject(TranslateService)`

```ts
interface FretboardDrillSummary {
  id: string
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  timer: { mode: string }
  noteCount: number | null
}
```

## Template

```
div.fretboard-notes-form

  @if loading()
    p-skeleton height="44px" styleClass="w-full"

  @else
    // Selector de FretboardDrill
    div.drill-picker-section
      label.field-label for="field-fretboard-drill"
        → 'exercise.fretboard_notes.field.drill' | translate

      div.drill-picker-row
        p-select id="field-fretboard-drill"
          [options]="allDrills()"
          [(ngModel)]="selectedDrillId"
          optionLabel="name"
          optionValue="id"
          [placeholder]="'exercise.fretboard_notes.drill_placeholder' | translate"
          styleClass="drill-select"
          (onChange): onDrillSelected($event)

        // Botón para abrir la biblioteca en nueva pestaña
        p-button [text] severity="secondary" icon="pi pi-external-link"
          [pTooltip]: 'exercise.fretboard_notes.go_to_library' | translate
          tooltipPosition="top"
          (onClick): router.navigate(['/library/fretboard-drills'])

        // Botón para crear inline
        p-button [text] severity="secondary" icon="pi pi-plus"
          [pTooltip]: 'exercise.fretboard_notes.create_inline' | translate
          tooltipPosition="top"
          (onClick): showInlineCreateDialog.set(true)

    // Preview del drill seleccionado
    @if selectedDrill()
      div.drill-preview
        div.drill-preview__row
          span.drill-preview__label → 'exercise.fretboard_notes.preview.fret_range' | translate
          span.drill-preview__value → selectedDrill().fretFrom + '–' + selectedDrill().fretTo
        div.drill-preview__row
          span.drill-preview__label → 'exercise.fretboard_notes.preview.strings' | translate
          span.drill-preview__value → selectedDrill().strings.join(', ')
        div.drill-preview__row
          span.drill-preview__label → 'exercise.fretboard_notes.preview.timer' | translate
          span.drill-preview__value
            → ('library.fretboard_drill.timer.' + selectedDrill().timer.mode) | translate
        div.drill-preview__row
          span.drill-preview__label → 'exercise.fretboard_notes.preview.note_count' | translate
          span.drill-preview__value
            → selectedDrill().noteCount !== null
              ? selectedDrill().noteCount
              : ('exercise.fretboard_notes.preview.infinite' | translate)

    // Sin drill seleccionado — estado vacío
    @else if !loading()
      p-message severity="info"
        [text]: 'exercise.fretboard_notes.no_drill_selected' | translate

  // Diálogo de creación inline
  // Reutiliza el mismo formulario de /library/fretboard-drills/new
  // pero dentro de un p-dialog
  p-dialog
    [visible]="showInlineCreateDialog()"
    (visibleChange)="showInlineCreateDialog.set($event)"
    [header]="'library.fretboard_drill.new_title' | translate"
    [modal]="true" [draggable]="false"
    [style]="{ width: '720px', maxWidth: '96vw' }"
    // El contenido del diálogo incrusta el formulario completo
    // usando app-fretboard-drill-inline-form (versión sin sticky header)
    app-fretboard-drill-inline-form
      (saved)="onInlineCreated($event)"
      (cancelled)="showInlineCreateDialog.set(false)"
```

## Interactions

- **ngOnInit**: `loadDrills()` + si `payload` no es null → `loadSelectedDrill(payload.fretboardDrillId)`.
- **loadDrills()**: `FretboardDrillService.getAll()` → `allDrills.set(result)`. `loading` true durante la llamada.
- **loadSelectedDrill(id)**: encuentra el drill en `allDrills()` o llama `FretboardDrillService.getById(id)` → `selectedDrill.set(result)`.
- **onDrillSelected(event)**: `selectedDrill.set(allDrills().find(d => d.id === event.value))` + emite `payloadChange.emit({ version: 1, fretboardDrillId: event.value })`.
- **onInlineCreated(drill)**: `allDrills.update(list => [...list, drill])` + `selectedDrill.set(drill)` + `showInlineCreateDialog.set(false)` + emite `payloadChange.emit({ version: 1, fretboardDrillId: drill.id })`.

## Layout

Columna única, sin card envolvente propia (la card la aporta el formulario padre). `display: flex; flex-direction: column; gap: 16px;`

`.drill-picker-row`: `display: flex; align-items: center; gap: 8px;` — el select crece (`flex: 1`), los botones son fijos.

`.drill-preview`: `padding: 12px 14px; background: var(--surface-ground); border: 1px solid var(--surface-border); border-radius: 6px; display: flex; flex-direction: column; gap: 6px;`

## Responsive

| Elemento            | Móvil (< 480px)   | Escritorio (≥ 480px)  |
| ------------------- | ----------------- | --------------------- |
| `.drill-picker-row` | `flex-wrap: wrap` | `flex-direction: row` |
| `.drill-select`     | `width: 100%`     | `flex: 1`             |

## CSS classes

```css
.fretboard-notes-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.drill-picker-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drill-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.drill-select {
  flex: 1;
}
.drill-preview {
  padding: 12px 14px;
  background: var(--surface-ground);
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.drill-preview__row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
}
.drill-preview__label {
  color: var(--text-color-secondary);
  min-width: 100px;
  flex-shrink: 0;
}
.drill-preview__value {
  color: var(--text-color);
  font-weight: 500;
}

@media (max-width: 479px) {
  .drill-picker-row {
    flex-wrap: wrap;
  }
  .drill-select {
    width: 100%;
  }
}
```

## i18n keys

| Key                                           | Spanish                                          |
| --------------------------------------------- | ------------------------------------------------ |
| `exercise.fretboard_notes.field.drill`        | Ejercicio de mástil                              |
| `exercise.fretboard_notes.drill_placeholder`  | Selecciona un ejercicio de mástil                |
| `exercise.fretboard_notes.go_to_library`      | Ir a la biblioteca de ejercicios de mástil       |
| `exercise.fretboard_notes.create_inline`      | Crear nuevo ejercicio de mástil                  |
| `exercise.fretboard_notes.no_drill_selected`  | Selecciona un ejercicio de mástil para continuar |
| `exercise.fretboard_notes.preview.fret_range` | Trastes                                          |
| `exercise.fretboard_notes.preview.strings`    | Cuerdas                                          |
| `exercise.fretboard_notes.preview.timer`      | Temporizador                                     |
| `exercise.fretboard_notes.preview.note_count` | Notas por sesión                                 |
| `exercise.fretboard_notes.preview.infinite`   | Infinitas                                        |
| `library.fretboard_drill.new_title`           | Nuevo ejercicio de mástil                        |
| `library.fretboard_drill.timer.countdown`     | Cuenta atrás                                     |
| `library.fretboard_drill.timer.metronome`     | Metrónomo                                        |
| `library.fretboard_drill.timer.free`          | Libre                                            |

## Validation

Este componente no gestiona validación propia — el formulario padre valida que `payload` no es null y que `fretboardDrillId` está presente. El botón guardar del formulario padre está deshabilitado si `selectedDrill()` es null.
