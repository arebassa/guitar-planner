# LibraryFretboardDrillFormPage

## Metadata

- **Type**: page
- **Selector**: `app-library-fretboard-drill-form-page`
- **File**: `frontend/src/app/infrastructure/library/library-fretboard-drill-form-page.component.ts`
- **Route (create)**: `/library/fretboard-drills/new`
- **Route (edit)**: `/library/fretboard-drills/:id/edit`

## Purpose

Formulario para crear y editar un FretboardDrill. Configura la ventana de trastes, las cuerdas activas, el pool de notas permitidas, el modo de temporizador, el modo de respuesta, el comportamiento ante respuestas incorrectas y el número de notas por sesión.

## State

- `drill = signal<FretboardDrill | null>(null)` — null en creación, poblado en edición
- `isEditMode = computed(() => this.drill() !== null)`
- `loading = signal(false)`
- `form: FormGroup` con controles:
  - `name: FormControl<string>` — requerido, min 1, max 100
  - `fretFrom: FormControl<number>` — requerido, 0–21
  - `fretTo: FormControl<number>` — requerido, 1–22, debe ser > fretFrom
  - `strings: FormControl<number[]>` — requerido, al menos 1 elemento (1–6)
  - `allowedNotes: FormControl<string[]>` — requerido, al menos 1 elemento
  - `timerMode: FormControl<'countdown' | 'metronome' | 'free'>` — requerido
  - `timerSeconds: FormControl<number>` — requerido si timerMode = 'countdown'; 5–300
  - `timerBpm: FormControl<number>` — requerido si timerMode = 'metronome'; 20–300
  - `answerMode: FormControl<'pool_only' | 'all_chromatic' | 'multiple_choice'>` — requerido
  - `choiceCount: FormControl<number>` — requerido si answerMode = 'multiple_choice'; 2–6
  - `onWrongAnswer: FormControl<'auto_advance' | 'manual_advance' | 'block_until_correct'>` — requerido
  - `noteCount: FormControl<number | null>` — null = infinito
- `isTouched = signal(false)`
- `pendingValidations = computed<ValidationItem[]>(...)`
- `fretboardDrillService = inject(FretboardDrillService)`
- `router = inject(Router)`
- `activatedRoute = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`
- `t = inject(TranslateService)`

## Constants

```typescript
const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const STRINGS = [1, 2, 3, 4, 5, 6] as const
const STRING_NAMES: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
```

## Template

### Sticky header

```
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()
    h1.page-title
      @if isEditMode() → 'library.fretboard_drill.edit_title' | translate
      @else            → 'library.fretboard_drill.new_title' | translate
    p-button severity="primary"
      [label]: 'action.save' | translate
      [disabled]: form.invalid || !isTouched()
      (onClick): onSave()
  @if isTouched() && form.invalid
    app-validation-summary [items]="pendingValidations()"
```

### Sección 1 — Identificación [formGroup]="form"

```
p-card
  header: → 'library.fretboard_drill.section.identity' | translate
  div.page-content

    // Nombre
    p-floatlabel
      input pInputText id="field-name" [formControl]="form.controls.name"
        (input): isTouched.set(true)
      label for="field-name" → 'library.fretboard_drill.field.name' | translate
```

### Sección 2 — Mástil [formGroup]="form"

```
p-card
  header: → 'library.fretboard_drill.section.fretboard' | translate
  div.page-content

    // Ventana de trastes — dos inputs en fila
    div.fret-range-row
      div.field
        label.field-label for="field-fret-from"
          → 'library.fretboard_drill.field.fret_from' | translate
        p-inputnumber id="field-fret-from"
          [formControl]="form.controls.fretFrom"
          [min]="0" [max]="21" [showButtons]="true"
          (onInput): isTouched.set(true)
      span.fret-range-sep → '–'
      div.field
        label.field-label for="field-fret-to"
          → 'library.fretboard_drill.field.fret_to' | translate
        p-inputnumber id="field-fret-to"
          [formControl]="form.controls.fretTo"
          [min]="1" [max]="22" [showButtons]="true"
          (onInput): isTouched.set(true)

    // Cuerdas — toggle buttons (1=e aguda … 6=E grave)
    div.field
      label.field-label → 'library.fretboard_drill.field.strings' | translate
      div.string-toggles
        @for s of [1,2,3,4,5,6]; track s
          button.string-btn type="button"
            [class.string-btn--active]="form.controls.strings.value.includes(s)"
            (click): toggleString(s)
            → STRING_NAMES[s]

    // Notas permitidas — grid cromático de 12 toggles
    div.field
      label.field-label → 'library.fretboard_drill.field.allowed_notes' | translate
      div.note-toggle-row
        @for note of chromaticNotes; track note
          button.note-btn type="button"
            [class.note-btn--active]="form.controls.allowedNotes.value.includes(note)"
            (click): toggleNote(note)
            → note
      // Atajos: Todas / Naturales / Limpiar
      div.note-shortcuts
        p-button [text] severity="secondary" size="small"
          [label]: 'library.fretboard_drill.notes.all' | translate
          (onClick): selectAllNotes()
        p-button [text] severity="secondary" size="small"
          [label]: 'library.fretboard_drill.notes.naturals' | translate
          (onClick): selectNaturalNotes()
        p-button [text] severity="secondary" size="small"
          [label]: 'library.fretboard_drill.notes.clear' | translate
          (onClick): clearNotes()
```

### Sección 3 — Temporizador [formGroup]="form"

```
p-card
  header: → 'library.fretboard_drill.section.timer' | translate
  div.page-content

    // Selector de modo
    div.field
      label.field-label → 'library.fretboard_drill.field.timer_mode' | translate
      p-selectbutton
        [options]="timerModeOptions"
        [formControl]="form.controls.timerMode"
        optionLabel="label" optionValue="value"
        (onChange): isTouched.set(true)

    // Parámetro condicional: countdown → segundos
    @if form.controls.timerMode.value === 'countdown'
      div.field
        p-floatlabel
          p-inputnumber id="field-timer-seconds"
            [formControl]="form.controls.timerSeconds"
            [min]="5" [max]="300"
            suffix=" s"
            (onInput): isTouched.set(true)
          label for="field-timer-seconds"
            → 'library.fretboard_drill.field.timer_seconds' | translate

    // Parámetro condicional: metronome → bpm
    @if form.controls.timerMode.value === 'metronome'
      div.field
        p-floatlabel
          p-inputnumber id="field-timer-bpm"
            [formControl]="form.controls.timerBpm"
            [min]="20" [max]="300"
            [showButtons]="true" [step]="5"
            suffix=" bpm"
            (onInput): isTouched.set(true)
          label for="field-timer-bpm"
            → 'library.fretboard_drill.field.timer_bpm' | translate
```

### Sección 4 — Respuestas [formGroup]="form"

```
p-card
  header: → 'library.fretboard_drill.section.answers' | translate
  div.page-content

    // Modo de respuesta
    div.field
      label.field-label → 'library.fretboard_drill.field.answer_mode' | translate
      p-selectbutton
        [options]="answerModeOptions"
        [formControl]="form.controls.answerMode"
        optionLabel="label" optionValue="value"
        (onChange): isTouched.set(true)

    // Parámetro condicional: multiple_choice → choiceCount
    @if form.controls.answerMode.value === 'multiple_choice'
      div.field
        p-floatlabel
          p-inputnumber id="field-choice-count"
            [formControl]="form.controls.choiceCount"
            [min]="2" [max]="6" [showButtons]="true"
            (onInput): isTouched.set(true)
          label for="field-choice-count"
            → 'library.fretboard_drill.field.choice_count' | translate

    // Comportamiento ante error
    div.field
      label.field-label → 'library.fretboard_drill.field.on_wrong_answer' | translate
      p-selectbutton
        [options]="wrongAnswerOptions"
        [formControl]="form.controls.onWrongAnswer"
        optionLabel="label" optionValue="value"
        (onChange): isTouched.set(true)

    // Número de notas por sesión (null = infinito)
    div.field
      label.field-label → 'library.fretboard_drill.field.note_count' | translate
      div.note-count-row
        p-togglebutton
          [formControl]="infiniteNoteCountControl"
          [onLabel]="'library.fretboard_drill.note_count.infinite' | translate"
          [offLabel]="'library.fretboard_drill.note_count.finite' | translate"
          (onChange): onNoteCountToggle($event)
        @if !infiniteNoteCountControl.value
          p-inputnumber
            [formControl]="form.controls.noteCount"
            [min]="1" [max]="200"
            (onInput): isTouched.set(true)
```

## Interactions

- **ngOnInit**:
  - Inicializa el formulario con valores por defecto (fretFrom: 0, fretTo: 12, strings: [1,2,3,4,5,6], allowedNotes: CHROMATIC_NOTES, timerMode: 'free', answerMode: 'pool_only', onWrongAnswer: 'auto_advance', noteCount: null).
  - En modo edición: `FretboardDrillService.getById(id)` → `drill.set(result)` → `patchForm(result)`.

- **patchForm(drill)**: llena todos los controles a partir del drill. No llama `isTouched.set(true)`.

- **toggleString(s)**: añade o elimina `s` del array de cuerdas seleccionadas; actualiza `form.controls.strings`.

- **toggleNote(note)**: añade o elimina la nota del array `allowedNotes`.

- **selectAllNotes()**: `form.controls.allowedNotes.setValue([...CHROMATIC_NOTES])` + `isTouched.set(true)`.

- **selectNaturalNotes()**: `form.controls.allowedNotes.setValue(['C','D','E','F','G','A','B'])` + `isTouched.set(true)`.

- **clearNotes()**: `form.controls.allowedNotes.setValue([])` + `isTouched.set(true)`.

- **infiniteNoteCountControl**: `FormControl<boolean>` standalone; inicializado a `true` si `drill.noteCount === null` (o en creación). Cuando se activa: `form.controls.noteCount.setValue(null)`. Cuando se desactiva: `form.controls.noteCount.setValue(20)`.

- **timerModeOptions**: `[{ label: t.instant('library.fretboard_drill.timer.countdown'), value: 'countdown' }, ...]`.

- **answerModeOptions**: idem para `pool_only / all_chromatic / multiple_choice`.

- **wrongAnswerOptions**: idem para `auto_advance / manual_advance / block_until_correct`.

- **navigateBack()**: `router.navigate(['/library/fretboard-drills'])`.

- **onSave()**:
  - Si `form.invalid` → no hace nada.
  - Construye payload con la estructura del FretboardDrill (incluyendo `timer` y `answerMode` como objetos anidados según el modo seleccionado).
  - Modo creación: `FretboardDrillService.create(payload)` → `navigateBack()`.
  - Modo edición: `FretboardDrillService.update(id, payload)` → `navigateBack()`.
  - En error: `p-toast severity="error"` con `i18n: 'library.fretboard_drill.save_error'`.

## Layout

Columna única. `max-width: 640px; margin: 0 auto; padding: 24px; gap: 24px;`

- Ventana de trastes: `display: flex; align-items: flex-end; gap: 8px;` — los dos inputs y el separador en fila.
- String toggles: `display: flex; gap: 8px;` — 6 botones en fila.
- Note toggle row: `display: grid; grid-template-columns: repeat(12, 1fr); gap: 4px;` — 12 botones en fila.
- Note shortcuts: `display: flex; gap: 8px; margin-top: 8px;`.
- Note count row: `display: flex; align-items: center; gap: 12px;`.

## Responsive

| Elemento         | Móvil (< 768px)                         | Escritorio (≥ 768px)                              |
| ---------------- | --------------------------------------- | ------------------------------------------------- |
| `.page-content`  | `padding: 16px; max-width: 100%`        | `padding: 24px; max-width: 640px; margin: 0 auto` |
| Note toggle grid | `grid-template-columns: repeat(6, 1fr)` | `repeat(12, 1fr)`                                 |
| `p-selectbutton` | apila verticalmente si hay > 2 opciones | en fila                                           |

## Loading state

En modo edición con `loading()` true: un `p-skeleton height="44px"` por campo visible. Error → `p-toast` + `navigateBack()`.

## Empty states

Sin listas en el formulario.

## CSS classes

```css
.sticky-header {
  position: sticky;
  top: var(--topnav-height, 56px);
  z-index: 99;
  background: var(--surface-card);
  border-bottom: 1px solid var(--surface-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.sticky-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  gap: 16px;
}
.page-title {
  flex: 1;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--text-color);
  margin: 0;
  text-align: center;
}
.page-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  max-width: 640px;
  margin: 0 auto;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.fret-range-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.fret-range-sep {
  padding-bottom: 10px;
  color: var(--text-color-secondary);
  font-weight: 600;
}
.string-toggles {
  display: flex;
  gap: 8px;
}
.string-btn {
  width: 40px;
  height: 40px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.85rem;
  font-weight: 700;
  font-family: 'Courier New', monospace;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.string-btn:hover:not(.string-btn--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.string-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 20%, transparent);
  color: var(--primary-color);
}
.note-toggle-row {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
}
.note-btn {
  height: 36px;
  padding: 0 2px;
  border: 1px solid var(--surface-border);
  border-radius: 4px;
  background: var(--surface-ground);
  color: var(--text-color);
  font-size: 0.75rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
  text-align: center;
}
.note-btn:hover:not(.note-btn--active) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}
.note-btn--active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 20%, transparent);
  color: var(--primary-color);
}
.note-shortcuts {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  flex-wrap: wrap;
}
.note-count-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

@media (max-width: 767px) {
  .sticky-header__bar {
    padding: 12px 16px;
  }
  .page-content {
    padding: 16px;
    max-width: 100%;
  }
  .note-toggle-row {
    grid-template-columns: repeat(6, 1fr);
  }
  .string-btn {
    width: 36px;
    height: 36px;
  }
}
```

## i18n keys

| Key                                                 | Spanish                                 |
| --------------------------------------------------- | --------------------------------------- |
| `library.fretboard_drill.new_title`                 | Nuevo ejercicio de mástil               |
| `library.fretboard_drill.edit_title`                | Editar ejercicio de mástil              |
| `library.fretboard_drill.section.identity`          | Identificación                          |
| `library.fretboard_drill.section.fretboard`         | Configuración del mástil                |
| `library.fretboard_drill.section.timer`             | Temporizador                            |
| `library.fretboard_drill.section.answers`           | Respuestas                              |
| `library.fretboard_drill.field.name`                | Nombre                                  |
| `library.fretboard_drill.field.fret_from`           | Desde traste                            |
| `library.fretboard_drill.field.fret_to`             | Hasta traste                            |
| `library.fretboard_drill.field.strings`             | Cuerdas                                 |
| `library.fretboard_drill.field.allowed_notes`       | Notas permitidas                        |
| `library.fretboard_drill.notes.all`                 | Todas                                   |
| `library.fretboard_drill.notes.naturals`            | Naturales                               |
| `library.fretboard_drill.notes.clear`               | Limpiar                                 |
| `library.fretboard_drill.field.timer_mode`          | Modo de temporizador                    |
| `library.fretboard_drill.field.timer_seconds`       | Segundos por nota                       |
| `library.fretboard_drill.field.timer_bpm`           | BPM del metrónomo                       |
| `library.fretboard_drill.field.answer_mode`         | Modo de respuesta                       |
| `library.fretboard_drill.field.choice_count`        | Número de opciones                      |
| `library.fretboard_drill.field.on_wrong_answer`     | Al responder mal                        |
| `library.fretboard_drill.field.note_count`          | Notas por sesión                        |
| `library.fretboard_drill.note_count.infinite`       | Infinitas                               |
| `library.fretboard_drill.note_count.finite`         | Número fijo                             |
| `library.fretboard_drill.timer.countdown`           | Cuenta atrás                            |
| `library.fretboard_drill.timer.metronome`           | Metrónomo                               |
| `library.fretboard_drill.timer.free`                | Libre                                   |
| `library.fretboard_drill.answer.pool_only`          | Solo pool activo                        |
| `library.fretboard_drill.answer.all_chromatic`      | Todas las notas                         |
| `library.fretboard_drill.answer.multiple_choice`    | Opción múltiple                         |
| `library.fretboard_drill.wrong.auto_advance`        | Avance automático                       |
| `library.fretboard_drill.wrong.manual_advance`      | Avance manual                           |
| `library.fretboard_drill.wrong.block_until_correct` | Bloquear hasta acertar                  |
| `library.fretboard_drill.save_error`                | Error al guardar el ejercicio de mástil |
| `action.save`                                       | Guardar                                 |
| `action.back`                                       | Volver                                  |

## Validation

| Key                                                 | fieldId               | Condición                                                  |
| --------------------------------------------------- | --------------------- | ---------------------------------------------------------- |
| `validation.fretboard_drill.name_required`          | `field-name`          | `form.controls.name.value` vacío                           |
| `validation.fretboard_drill.fret_range_invalid`     | `field-fret-to`       | `fretTo <= fretFrom`                                       |
| `validation.fretboard_drill.strings_required`       | —                     | `form.controls.strings.value.length === 0`                 |
| `validation.fretboard_drill.notes_required`         | —                     | `form.controls.allowedNotes.value.length === 0`            |
| `validation.fretboard_drill.timer_seconds_required` | `field-timer-seconds` | `timerMode === 'countdown'` y `timerSeconds` es null       |
| `validation.fretboard_drill.timer_bpm_required`     | `field-timer-bpm`     | `timerMode === 'metronome'` y `timerBpm` es null           |
| `validation.fretboard_drill.choice_count_required`  | `field-choice-count`  | `answerMode === 'multiple_choice'` y `choiceCount` es null |
