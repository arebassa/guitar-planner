# LibraryFretboardDrillFormPage

## Metadata

- **Type**: page (contains a reusable child component)
- **Page selector**: `app-library-fretboard-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-fretboard-drill-form-page.component.ts`
- **Form selector**: `app-fretboard-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/fretboard-drill-form.component.ts`
- **Route (create)**: `/library/fretboard-drills/new`
- **Route (edit)**: `/library/fretboard-drills/:id/edit`
- **Route (view, read-only)**: `/library/fretboard-drills/:id`, `route.data.viewOnly = true` sets `readOnly` on the child form

## Purpose

Formulario para crear y editar un FretboardDrill. Configura la ventana de trastes, las cuerdas activas, el pool de notas permitidas, el número de notas por sesión, el modo de temporizador, el modo de respuesta y el comportamiento ante respuestas incorrectas.

Este formulario sigue un patrón distinto al de `degrees-drill-form`/`sweep-drill-form`/`spiderwalk-drill-form`: el child component no tiene botones Guardar/Cancelar propios ni resumen de validación — emite continuamente el valor actual (o `null` si es inválido) vía `(formChange)`, y es la página quien mantiene ese valor y expone el botón Guardar en la cabecera del shell (`header-actions`).

## State (page component `app-library-fretboard-drill-form-page`)

```ts
router = inject(Router)
route = inject(ActivatedRoute)
service = inject(FretboardDrillService)
messageService = inject(MessageService)
t = inject(TranslateService)

drill = signal<FretboardDrill | null>(null) // null en creación; cargado en edición/vista
isEditMode = computed(() => drill() !== null)
loaded = signal(false) // true una vez ha terminado el intento de carga (éxito o error)
formValue = signal<FretboardDrillFormValue | null>(null) // último valor emitido por el child form; null = inválido
viewOnly = signal(false) // set from route.data.viewOnly in ngOnInit
```

## State (form component `app-fretboard-drill-form`)

```ts
@Input() drill: FretboardDrill | null = null
@Input() readOnly = false
@Output() formChange = new EventEmitter<FretboardDrillFormValue | null>()

allNotes: ChromaticNote[] = CHROMATIC_NOTES   // ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
stringOptions = [1, 2, 3, 4, 5, 6]

selectedStrings = signal<number[]>([1, 2, 3, 4, 5, 6])
selectedNotes = signal<ChromaticNote[]>([...CHROMATIC_NOTES])
infinite = signal(false)                       // true = noteCount null (sesión abierta)
timerMode = signal<'free' | 'countdown' | 'metronome'>('free')
answerMode = signal<'pool_only' | 'all_chromatic' | 'multiple_choice'>('pool_only')

form = new FormGroup({
  name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  fretFrom: new FormControl(0, { nonNullable: true }),
  fretTo: new FormControl(12, { nonNullable: true }),
  noteCount: new FormControl<number | null>(null),
  timerSeconds: new FormControl(60, { nonNullable: true }),
  timerBpm: new FormControl(80, { nonNullable: true }),
  choiceCount: new FormControl(4, { nonNullable: true }),
  onWrongAnswer: new FormControl<FretboardOnWrongAnswer>('auto_advance', { nonNullable: true }),
})

isValid = computed(() =>
  !!form.controls.name.value?.trim() &&
  selectedStrings().length > 0 &&
  selectedNotes().length > 0 &&
  form.controls.fretTo.value > form.controls.fretFrom.value
)

timerModeOptions = [
  { label: 'Libre', value: 'free' },
  { label: 'Cuenta atrás', value: 'countdown' },
  { label: 'Metrónomo', value: 'metronome' },
]
answerModeOptions = [
  { label: 'Solo las del ejercicio', value: 'pool_only' },
  { label: 'Las 12 notas', value: 'all_chromatic' },
  { label: 'Opción múltiple', value: 'multiple_choice' },
]
onWrongAnswerOptions = [
  { label: 'Avance automático', value: 'auto_advance' },
  { label: 'Avance manual', value: 'manual_advance' },
  { label: 'Bloquear', value: 'block_until_correct' },
]
```

Nota deliberada sobre estas tres listas de opciones: a diferencia del resto de la app, sus `label` son literales en español fijados en el componente, no claves i18n traducidas vía `| translate`. Esto es fiel al código actual — no inventar una traducción que no existe.

## Constants

```typescript
import { CHROMATIC_NOTES, NATURAL_NOTES, ENHARMONIC_LABEL } from '../../domain/fretboard-drill'
```

`noteLabel(note)` usa `ENHARMONIC_LABEL[note] ?? note` para mostrar el nombre visible de cada nota (p. ej. enarmónicos).

## Template

### Page shell (page component)

Uses the shared `app-form-page-shell` instead of a hand-rolled sticky header. `contentWidth="fluid"`. `loading` is bound to `!loaded()` (the shell shows its built-in skeleton until the load attempt — success or failure — completes). No `loadError`/`loadErrorKey` input is passed — a load failure is reported via toast (see Interactions), not the shell's error state. There is no `showSaveButton`/`canSave`/`validationItems` usage either: the Guardar button is projected manually into `header-actions`, and there is no `<app-validation-summary>` anywhere on this page.

```
p-toast

app-form-page-shell
  [titleKey]: viewOnly() ? 'library.fretboard_drill.view_title' : 'library.fretboard_drill.new'
  [titleText]: isEditMode() ? (drill()?.name ?? '') : null
  [loading]: !loaded()
  contentWidth="fluid"
  (back): navigateBack()

  @if (!viewOnly()) {
    p-button header-actions
      [label]: 'action.save' | translate
      [disabled]: !formValue()
      (onClick): onSave()
  }

  ng-template formPageShellContent
    p-card
      app-fretboard-drill-form
        [drill]: drill()
        [readOnly]: viewOnly()
        (formChange): onFormChange($event)
```

### Form component (`app-fretboard-drill-form`) — single flat template, no section cards

```
div [formGroup]="form"

  // Nombre
  div.form-field
    label.form-label for="drill-name" → 'library.fretboard_drill.field.name' | translate
    input pInputText id="drill-name" formControlName="name" style="width:100%"

  // Ventana de trastes
  div.form-row
    div.form-field
      label.form-label → 'library.fretboard_drill.field.fret_from' | translate
      p-inputnumber formControlName="fretFrom" [min]="0" [max]="21" [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    div.form-field
      label.form-label → 'library.fretboard_drill.field.fret_to' | translate
      p-inputnumber formControlName="fretTo" [min]="1" [max]="22" [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"

  // Cuerdas — chips 1..6, etiquetadas e/B/G/D/A/E encima
  div.form-field
    label.form-label → 'library.fretboard_drill.field.strings' | translate
    div.string-labels
      span → 'e'  span → 'B'  span → 'G'  span → 'D'  span → 'A'  span → 'E'
    div.toggle-group
      @for (s of stringOptions; track s)
        span.toggle-chip.string-label
          [class.active]: selectedStrings().includes(s)
          (click): toggleString(s)
          → s   // '1', '2', ... '6' — el número de cuerda, no el nombre de nota

  // Notas permitidas — chips por cada nota cromática
  div.form-field
    label.form-label → 'library.fretboard_drill.field.allowed_notes' | translate
    div.toggle-group
      @for (note of allNotes; track note)
        span.toggle-chip
          [class.active]: selectedNotes().includes(note)
          (click): toggleNote(note)
          → noteLabel(note)
    div.shortcut-row
      p-button size="small" severity="secondary" [outlined] [disabled]="readOnly"
        [label]: 'library.fretboard_drill.field.natural_only' | translate
        (onClick): setNaturalNotes()
      p-button size="small" severity="secondary" [outlined] [disabled]="readOnly"
        [label]: 'library.fretboard_drill.field.all_notes' | translate
        (onClick): setAllNotes()

  // Número de notas por sesión
  div.form-field
    label.form-label → 'library.fretboard_drill.field.note_count' | translate
    div.inline-row
      p-inputnumber formControlName="noteCount" [min]="1" [showButtons] buttonLayout="horizontal"
        incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
        [disabled]: infinite() || readOnly
      p-toggleswitch [ngModel]="infinite()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
        (onChange): setInfinite($event.checked)
        inputId="infinite-toggle"
      label for="infinite-toggle" style="font-size:0.875rem;cursor:pointer"
        → 'library.fretboard_drill.field.infinite' | translate

  // Modo de temporizador
  div.form-field
    label.form-label → 'library.fretboard_drill.field.timer_mode' | translate
    p-selectbutton [options]="timerModeOptions" optionLabel="label" optionValue="value"
      [ngModel]="timerMode()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
      (onChange): setTimerMode($event.value)
    @if (timerMode() === 'countdown')
      div.form-field.conditional-input
        label.form-label → 'library.fretboard_drill.field.countdown_seconds' | translate
        p-inputnumber formControlName="timerSeconds" [min]="5" [max]="3600" [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"
    @if (timerMode() === 'metronome')
      div.form-field.conditional-input
        label.form-label → 'library.fretboard_drill.field.metronome_bpm' | translate
        p-inputnumber formControlName="timerBpm" [min]="20" [max]="400" [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"

  // Modo de respuesta
  div.form-field
    label.form-label → 'library.fretboard_drill.field.answer_mode' | translate
    p-selectbutton [options]="answerModeOptions" optionLabel="label" optionValue="value"
      [ngModel]="answerMode()" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
      (onChange): setAnswerMode($event.value)
    @if (answerMode() === 'multiple_choice')
      div.form-field.conditional-input
        label.form-label → 'library.fretboard_drill.field.choice_count' | translate
        p-inputnumber formControlName="choiceCount" [min]="2" [max]="12" [showButtons] buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus"

  // Comportamiento ante error
  div.form-field
    label.form-label → 'library.fretboard_drill.field.on_wrong_answer' | translate
    p-selectbutton [options]="onWrongAnswerOptions" optionLabel="label" optionValue="value"
      [ngModel]="form.value.onWrongAnswer" [ngModelOptions]="{standalone:true}" [disabled]="readOnly"
      (onChange): form.controls.onWrongAnswer.setValue($event.value)
```

No hay botones Guardar/Cancelar ni resumen de validación dentro de este componente — viven en la página (ver arriba).

## Interactions

### Page component

- **ngOnInit()**:
  - `viewOnly.set(!!route.snapshot.data['viewOnly'])`.
  - Lee `:id` de la ruta. Si existe: `try { drill.set(await service.getById(id)) } catch { messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('library.fretboard_drill.load_error') }) }`.
  - `loaded.set(true)` (siempre, éxito o error).

- **onFormChange(value: FretboardDrillFormValue | null)**: `formValue.set(value)`.

- **onSave()**:
  - Si `viewOnly()` → return.
  - `const value = formValue(); if (!value) return`.
  - Modo edición (`drill()` no nulo): `service.update(drill()!.id, value)`. Modo creación: `service.create(value)`.
  - En éxito: `router.navigate(['/library/fretboard-drills'])`.
  - En error: `messageService.add({ severity: 'error', summary: t.instant('common.error'), detail: t.instant('library.fretboard_drill.save_error') })`.

- **navigateBack()**: `router.navigate(['/library/fretboard-drills'])`.

### Form component

- **ngOnInit()**: si `drill` no es null, `populateFrom(drill)`. Si `readOnly`, `form.disable({ emitEvent: false })`. Se suscribe a `form.valueChanges` → `emitChange()`.

- **ngOnChanges(changes)**: si cambia el `@Input() drill` y no es null, vuelve a llamar `populateFrom(drill)` y, si `readOnly`, deshabilita el form de nuevo.

- **populateFrom(drill)**: rellena `form` (name/fretFrom/fretTo/noteCount/timerSeconds o timerBpm/choiceCount/onWrongAnswer) y las señales (`selectedStrings`, `selectedNotes`, `infinite`, `timerMode`, `answerMode`) a partir del drill cargado.

- **toggleString(s)** / **toggleNote(note)**: si `readOnly` → return. Añade o quita del array correspondiente; llama `emitChange()`.

- **setNaturalNotes()**: `selectedNotes.set([...NATURAL_NOTES])`; `emitChange()`. **setAllNotes()**: `selectedNotes.set([...CHROMATIC_NOTES])`; `emitChange()`. Ambas no-op si `readOnly`.

- **setInfinite(val)**: si `readOnly` → return. `infinite.set(val)`; si `val` → `form.controls.noteCount.setValue(null)`; `emitChange()`.

- **setTimerMode(mode)** / **setAnswerMode(mode)**: si `readOnly` → return. Actualiza la señal correspondiente; `emitChange()`.

- **getValue(): FretboardDrillFormValue | null**: si `!isValid()` → `null`. Si no, construye el `FretboardDrillFormValue` completo, incluyendo `timer` (objeto `{mode:'countdown', seconds}` / `{mode:'metronome', bpm}` / `{mode:'free'}` según `timerMode()`) y `answerMode` (objeto `{mode:'multiple_choice', choiceCount}` / `{mode:'all_chromatic'}` / `{mode:'pool_only'}` según la señal `answerMode()`), y `noteCount: infinite() ? null : form.value.noteCount`.

- **emitChange()**: `formChange.emit(this.getValue())` — se llama tras cada cambio relevante (form.valueChanges, toggles, shortcuts, modo de timer/respuesta/infinito).

## Layout

`p-card` sin `header`, envolviendo el formulario — el shell (`contentWidth="fluid"`) le da el ancho; el `p-card` no impone su propio `max-width`.

- Ventana de trastes: `display: flex; gap: 16px; align-items: flex-start;` (`.form-row`).
- Toggle groups (cuerdas y notas): `display: flex; flex-wrap: wrap; gap: 6px;`.
- Note count row: `display: flex; align-items: center; gap: 10px;` (`.inline-row`).

## Responsive

| Elemento         | Móvil (< 768px)                                                                                        | Escritorio (≥ 768px)  |
| ---------------- | ------------------------------------------------------------------------------------------------------ | --------------------- |
| Shell content    | `padding: 0 0 32px` (fluid, ver shell)                                                                 | `padding: 24px`       |
| `.form-row`      | hereda flex-wrap natural de PrimeNG; no hay regla explícita para apilar en columna                     | `flex-direction: row` |
| `p-selectbutton` | se ajusta al ancho disponible por defecto de PrimeNG; no hay CSS de ancho explícito en este componente | ídem                  |

No hay media queries propias en `fretboard-drill-form.component.ts` — el único comportamiento responsive de esta página viene del shell.

## Loading state

Página: `[loading]="!loaded()"` en el shell — mientras es `true`, se muestra el skeleton incorporado del shell (altura grande por defecto, `largeSkeletonHeight` no especificado → `120px`). Un fallo de carga no activa el estado `loadError` del shell — se reporta vía toast (`library.fretboard_drill.load_error`) y la página igual termina en `loaded()=true` con `drill()` en `null`.

## Empty states

Sin listas en el formulario. No aplica.

## CSS classes (component-scoped — `fretboard-drill-form.component.ts`)

```css
.form-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 16px;
}
.form-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.form-row {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.form-row .form-field {
  flex: 1;
}
.toggle-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.toggle-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--surface-border);
  background: var(--surface-card);
  color: var(--text-color);
  font-size: 0.875rem;
  font-weight: 500;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  user-select: none;
}
.toggle-chip.active {
  background: var(--primary-color);
  color: var(--primary-color-text);
  border-color: var(--primary-color);
}
.string-label {
  width: 36px;
  height: 36px;
}
.string-labels {
  display: flex;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--text-color-secondary);
  padding-bottom: 2px;
}
.shortcut-row {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.conditional-input {
  margin-top: 10px;
}
.inline-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
```

La página (`library-fretboard-drill-form-page.component.ts`) no define CSS propio — todo el layout de cabecera/ancho viene de `app-form-page-shell`.

## i18n keys

| Key                                               | Spanish                                  |
| ------------------------------------------------- | ---------------------------------------- |
| `library.fretboard_drill.new`                     | Nuevo ejercicio de mástil                |
| `library.fretboard_drill.view_title`              | Ver ejercicio de mástil                  |
| `library.fretboard_drill.load_error`              | Error al cargar los ejercicios de mástil |
| `library.fretboard_drill.save_error`              | Error al guardar el ejercicio de mástil  |
| `library.fretboard_drill.field.name`              | Nombre                                   |
| `library.fretboard_drill.field.fret_from`         | Traste inicial                           |
| `library.fretboard_drill.field.fret_to`           | Traste final                             |
| `library.fretboard_drill.field.strings`           | Cuerdas                                  |
| `library.fretboard_drill.field.allowed_notes`     | Notas permitidas                         |
| `library.fretboard_drill.field.natural_only`      | Solo naturales                           |
| `library.fretboard_drill.field.all_notes`         | Todas las notas                          |
| `library.fretboard_drill.field.note_count`        | Número de notas                          |
| `library.fretboard_drill.field.infinite`          | Infinito                                 |
| `library.fretboard_drill.field.timer_mode`        | Modo temporizador                        |
| `library.fretboard_drill.field.countdown_seconds` | Segundos                                 |
| `library.fretboard_drill.field.metronome_bpm`     | BPM                                      |
| `library.fretboard_drill.field.answer_mode`       | Presentación de respuestas               |
| `library.fretboard_drill.field.choice_count`      | Número de opciones                       |
| `library.fretboard_drill.field.on_wrong_answer`   | En respuesta incorrecta                  |
| `action.save`                                     | Guardar                                  |
| `action.back`                                     | Volver                                   |

Los `label` de `timerModeOptions`/`answerModeOptions`/`onWrongAnswerOptions` (p. ej. "Libre", "Cuenta atrás", "Metrónomo", "Solo las del ejercicio", "Avance automático"...) son literales en español fijados en el componente — no son claves i18n. No inventar claves para ellos.

## Validation

No existe `ValidationItem[]`/`<app-validation-summary>` en esta página ni en el form component. La única señal de validez es `isValid()` (ver State del form component), que gatea si `getValue()` devuelve un valor no-nulo; la página deshabilita el botón Guardar con `[disabled]="!formValue()"` — no hay mensajes de error específicos por campo ni tooltip explicando por qué está deshabilitado.

Condición exacta de `isValid()`:

```ts
!!form.controls.name.value?.trim() &&
  selectedStrings().length > 0 &&
  selectedNotes().length > 0 &&
  form.controls.fretTo.value > form.controls.fretFrom.value
```
