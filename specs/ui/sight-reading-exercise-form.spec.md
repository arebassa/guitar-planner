# SightReadingExerciseForm

## Metadata

- **Type**: component (sección dentro del formulario de ejercicio)
- **Selector**: `app-sight-reading-exercise-form`
- **File**: `frontend/src/app/infrastructure/exercise-types/sight-reading-exercise-form.component.ts`
- **Usado desde**: formulario de creación/edición de ejercicio cuando `exercise.type === 'sight_reading'`

## Purpose

Sección de configuración específica del tipo `sight_reading`. Permite seleccionar una Escala y una digitación obligatoria, configurar los parámetros rítmicos, los rangos de notas (NoteRange) activos, el contorno melódico y la pantalla de preparación.

## Inputs / Outputs

```ts
@Input() payload: SightReadingPayload | null = null   // null en creación
@Output() payloadChange = new EventEmitter<SightReadingPayload>()

interface SightReadingPayload {
  version: 1
  scaleId: string
  scaleFingerId: string               // obligatorio
  timeSignature: '4/4' | '3/4' | '2/4'
  barCount: number
  noteFigures: {
    half: boolean
    quarter: boolean
    eighth: boolean
    sixteenth: boolean
  }
  includeRests: boolean
  melodicContour: 'stepwise' | 'mixed' | 'random'
  noteRanges: NoteRangeEntry[]        // mínimo 1
  showPreparationScreen: boolean
}

interface NoteRangeEntry {
  name?: string                       // si vacío, se muestra "{from}–{to}"
  from: string                        // nota escrita, e.g. 'C4'
  to: string                          // nota escrita, e.g. 'E4'
}
```

## State (interno)

- `allScales = signal<ScaleSummary[]>([])` — escalas disponibles
- `selectedScale = signal<ScaleWithFingerings | null>(null)` — escala cargada con sus digitaciones
- `loading = signal(false)`
- `noteRanges = signal<NoteRangeDraft[]>([])` — lista editable de rangos; mínimo 1
- `form: FormGroup` con controles:
  - `scaleId: FormControl<string | null>` — requerido
  - `scaleFingerId: FormControl<string | null>` — requerido
  - `timeSignature: FormControl<'4/4' | '3/4' | '2/4'>` — default `'4/4'`
  - `barCount: FormControl<number>` — default `8`, mín `1`
  - `figureHalf: FormControl<boolean>` — default `false`
  - `figureQuarter: FormControl<boolean>` — default `true`
  - `figureEighth: FormControl<boolean>` — default `true`
  - `figureSixteenth: FormControl<boolean>` — default `false`
  - `includeRests: FormControl<boolean>` — default `false`
  - `melodicContour: FormControl<'stepwise' | 'mixed' | 'random'>` — default `'mixed'`
  - `showPreparationScreen: FormControl<boolean>` — default `true`
- `scaleService = inject(ScaleService)`
- `router = inject(Router)`
- `t = inject(TranslateService)`

```ts
interface ScaleSummary {
  id: string
  name: string // "{root} {scaleTypeName}"
  fingeringCount: number
}

interface ScaleWithFingerings extends ScaleSummary {
  fingerings: Array<{ id: string; label: string }>
}

interface NoteRangeDraft {
  id: string // UUID local para track by
  name: string // vacío = usa fallback "{from}–{to}"
  from: string // e.g. 'C4'
  to: string // e.g. 'E4'
}
```

## Template

```
div.sight-reading-form [formGroup]="form"

  @if loading()
    p-skeleton height="44px" styleClass="w-full mb-2"
    p-skeleton height="44px" styleClass="w-full mb-2"
    p-skeleton height="44px" styleClass="w-full"

  @else

    ── Sección 1: Escala ──────────────────────────────────────

    div.form-section
      h3.section-title  i18n: 'exercise.sight_reading.section.scale'

      // Selector de escala
      div.field
        label.field-label for="field-sr-scale"
          i18n: 'exercise.sight_reading.field.scale'
        div.picker-row
          p-select id="field-sr-scale"
            [options]: allScales()
            [formControl]: form.controls.scaleId
            optionLabel: 'name'
            optionValue: 'id'
            [placeholder]: 'exercise.sight_reading.scale_placeholder' | translate
            [filter]: true
            filterBy: 'name'
            styleClass: 'scale-select'
            (onChange): onScaleSelected($event)
          p-button [text] severity="secondary" icon="pi pi-external-link"
            [pTooltip]: 'exercise.sight_reading.go_to_library' | translate
            tooltipPosition: 'top'
            (onClick): router.navigate(['/library/scales'])

      // Sin escala seleccionada
      @if !form.controls.scaleId.value
        p-message severity="info"
          [text]: 'exercise.sight_reading.no_scale_selected' | translate

      // Selector de digitación (obligatorio)
      @if selectedScale() && selectedScale().fingerings.length > 0
        div.field
          label.field-label for="field-sr-fingering"
            i18n: 'exercise.sight_reading.field.fingering'
          p-select id="field-sr-fingering"
            [options]: selectedScale().fingerings
            [formControl]: form.controls.scaleFingerId
            optionLabel: 'label'
            optionValue: 'id'
            [placeholder]: 'exercise.sight_reading.fingering_placeholder' | translate
            (onChange): emitPayload()
          p-message severity="warn" styleClass="mt-1"
            [text]: 'exercise.sight_reading.fingering_required_note' | translate

      // Escala seleccionada pero sin digitaciones
      @if selectedScale() && selectedScale().fingerings.length === 0
        p-message severity="warn"
          [text]: 'exercise.sight_reading.no_fingerings' | translate

    ── Sección 2: Configuración rítmica ───────────────────────

    div.form-section
      h3.section-title  i18n: 'exercise.sight_reading.section.rhythm'

      // Tipo de compás
      div.field
        label.field-label  i18n: 'exercise.sight_reading.field.time_signature'
        p-selectbutton
          [options]: timeSignatureOptions
          [formControl]: form.controls.timeSignature
          optionLabel: 'label'
          optionValue: 'value'
          (onChange): emitPayload()

      // Número de compases
      div.field
        label.field-label for="field-sr-barcount"
          i18n: 'exercise.sight_reading.field.bar_count'
        p-inputnumber id="field-sr-barcount"
          [formControl]: form.controls.barCount
          [min]: 1
          [max]: 64
          [inputStyle]: { width: '80px' }
          (onInput): emitPayload()

      // Figuras rítmicas
      div.field
        label.field-label  i18n: 'exercise.sight_reading.field.note_figures'
        div.figures-row
          div.figure-check
            p-checkbox inputId="fig-half"
              [formControl]: form.controls.figureHalf
              [binary]: true
              (onChange): emitPayload()
            label for="fig-half"
              i18n: 'exercise.sight_reading.figure.half'
          div.figure-check
            p-checkbox inputId="fig-quarter"
              [formControl]: form.controls.figureQuarter
              [binary]: true
              (onChange): emitPayload()
            label for="fig-quarter"
              i18n: 'exercise.sight_reading.figure.quarter'
          div.figure-check
            p-checkbox inputId="fig-eighth"
              [formControl]: form.controls.figureEighth
              [binary]: true
              (onChange): emitPayload()
            label for="fig-eighth"
              i18n: 'exercise.sight_reading.figure.eighth'
          div.figure-check
            p-checkbox inputId="fig-sixteenth"
              [formControl]: form.controls.figureSixteenth
              [binary]: true
              (onChange): emitPayload()
            label for="fig-sixteenth"
              i18n: 'exercise.sight_reading.figure.sixteenth'

        // Aviso: al menos una figura requerida
        @if noFigureSelected()
          p-message severity="error" styleClass="mt-1"
            [text]: 'exercise.sight_reading.figures_required' | translate

      // Incluir silencios
      div.field.field--inline
        p-toggleswitch inputId="sr-rests"
          [formControl]: form.controls.includeRests
          (onChange): emitPayload()
        label for="sr-rests"
          i18n: 'exercise.sight_reading.field.include_rests'

      // Contorno melódico
      div.field
        label.field-label  i18n: 'exercise.sight_reading.field.melodic_contour'
        p-selectbutton
          [options]: melodicContourOptions
          [formControl]: form.controls.melodicContour
          optionLabel: 'label'
          optionValue: 'value'
          (onChange): emitPayload()

    ── Sección 3: Rangos de notas ─────────────────────────────

    div.form-section
      h3.section-title  i18n: 'exercise.sight_reading.section.note_ranges'
      p.section-hint  i18n: 'exercise.sight_reading.note_ranges_hint'

      @for (range of noteRanges(); track range.id; let i = $index)
        div.range-card

          div.range-card__header
            span.range-card__index  {{ i + 1 }}
            @if (i === 0 && noteRanges().length > 1)
              p-tag severity="secondary" styleClass="default-badge"
                [value]: 'exercise.sight_reading.range.default_badge' | translate

            div.range-card__actions
              p-button icon="pi pi-arrow-up" [text] size="small" severity="secondary"
                [disabled]: i === 0
                (onClick): moveRange(i, -1)
                [aria-label]: 'action.move_up' | translate
              p-button icon="pi pi-arrow-down" [text] size="small" severity="secondary"
                [disabled]: i === noteRanges().length - 1
                (onClick): moveRange(i, 1)
                [aria-label]: 'action.move_down' | translate
              p-button icon="pi pi-times" [text] size="small" severity="danger"
                [disabled]: noteRanges().length === 1
                (onClick): removeRange(i)
                [aria-label]: 'action.remove' | translate

          div.range-card__body

            // Nombre (opcional)
            div.field
              label.field-label for="range-name-{{ i }}"
                i18n: 'exercise.sight_reading.range.name'
                span.optional  ({{ 'form.optional' | translate }})
              input pInputText id="range-name-{{ i }}"
                [(ngModel)]: range.name
                [placeholder]: rangeDisplayName(range) | translate
                (ngModelChange): onRangeChanged()
                style: 'width: 100%'

            div.range-from-to
              // Nota inicial
              div.field.field--compact
                label.field-label for="range-from-{{ i }}"
                  i18n: 'exercise.sight_reading.range.from'
                p-select id="range-from-{{ i }}"
                  [options]: writtenNoteOptions
                  [(ngModel)]: range.from
                  optionLabel: 'label'
                  optionValue: 'value'
                  (onChange): onRangeChanged()

              span.range-separator  →

              // Nota final
              div.field.field--compact
                label.field-label for="range-to-{{ i }}"
                  i18n: 'exercise.sight_reading.range.to'
                p-select id="range-to-{{ i }}"
                  [options]: writtenNoteOptions
                  [(ngModel)]: range.to
                  optionLabel: 'label'
                  optionValue: 'value'
                  (onChange): onRangeChanged()

            // Aviso si "to" ≤ "from"
            @if !rangeIsValid(range)
              p-message severity="error" styleClass="mt-1"
                [text]: 'exercise.sight_reading.range.invalid' | translate

      // Botón añadir rango
      div.add-range-row
        p-button type="button" severity="secondary" [outlined]="true" size="small"
          icon: 'pi pi-plus'
          [label]: 'exercise.sight_reading.add_range' | translate
          (onClick): addRange()

    ── Sección 4: Pantalla de preparación ────────────────────

    div.form-section
      h3.section-title  i18n: 'exercise.sight_reading.section.execution'

      div.field.field--inline
        p-toggleswitch inputId="sr-prep-screen"
          [formControl]: form.controls.showPreparationScreen
          (onChange): emitPayload()
        label for="sr-prep-screen"
          i18n: 'exercise.sight_reading.field.show_preparation_screen'

      p.field-hint
        @if form.controls.showPreparationScreen.value
          i18n: 'exercise.sight_reading.prep_screen_hint.on'
        @else
          i18n: 'exercise.sight_reading.prep_screen_hint.off'
```

> **`writtenNoteOptions`** — constante en la clase, notas cromáticas en pitch escrito de C3 a B6:
>
> ```ts
> const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
> const OCTAVES = [3, 4, 5, 6]
> writtenNoteOptions = OCTAVES.flatMap((oct) =>
>   NOTES.map((n) => ({ value: `${n}${oct}`, label: `${n}${oct}` })),
> )
> // 48 opciones: C3 … B6
> ```

> **`timeSignatureOptions`**:
>
> ```ts
> ;[
>   { value: '4/4', label: '4/4' },
>   { value: '3/4', label: '3/4' },
>   { value: '2/4', label: '2/4' },
> ]
> ```

> **`melodicContourOptions`**:
>
> ```ts
> ;[
>   { value: 'stepwise', label: t.instant('exercise.sight_reading.contour.stepwise') },
>   { value: 'mixed', label: t.instant('exercise.sight_reading.contour.mixed') },
>   { value: 'random', label: t.instant('exercise.sight_reading.contour.random') },
> ]
> ```

## Interactions

- **`ngOnInit()`**: llama `loadScales()`. Si `payload !== null`, llama `patchForm(payload)`.

- **`loadScales()`**: `ScaleService.getAll()` → `allScales.set(result)`. `loading` true durante la llamada. Si `payload.scaleId`, también `loadScaleWithFingerings(payload.scaleId)`.

- **`patchForm(payload)`**: `form.patchValue(...)` con todos los campos. Reconstruye `noteRanges.set(payload.noteRanges.map(r => ({ id: uuid(), ...r })))`.

- **`onScaleSelected(event)`**: `form.controls.scaleFingerId.setValue(null)`. Llama `loadScaleWithFingerings(event.value)`. Llama `emitPayload()`.

- **`loadScaleWithFingerings(id)`**: `ScaleService.getById(id)` → `selectedScale.set(result)`.

- **`addRange()`**: añade a `noteRanges` una entrada con `id: uuid(), name: '', from: 'E4', to: 'F5'`. Llama `emitPayload()`.

- **`removeRange(index)`**: elimina el rango en `index`. Sólo activo si `noteRanges().length > 1`. Llama `emitPayload()`.

- **`moveRange(index, delta)`**: intercambia el rango en `index` con el de `index + delta`. Llama `emitPayload()`.

- **`onRangeChanged()`**: llama `emitPayload()`.

- **`rangeDisplayName(range)`**: si `range.name` no está vacío, devuelve `range.name`; si no, `'${range.from}–${range.to}'`.

- **`rangeIsValid(range)`**: devuelve `true` si `writtenNoteIndex(range.from) < writtenNoteIndex(range.to)`. `writtenNoteIndex` convierte la nota a su posición ordinal en `writtenNoteOptions`.

- **`noFigureSelected()`**: `computed` — devuelve `true` si los cuatro controles de figura son `false`.

- **`isValid()`**: `computed` — `true` cuando:
  - `form.controls.scaleId.value` no es null
  - `form.controls.scaleFingerId.value` no es null
  - `!noFigureSelected()`
  - `noteRanges().length >= 1`
  - `noteRanges().every(r => rangeIsValid(r))`

- **`emitPayload()`**: sólo emite si `isValid()`. Emite:
  ```ts
  payloadChange.emit({
    version: 1,
    scaleId: form.controls.scaleId.value!,
    scaleFingerId: form.controls.scaleFingerId.value!,
    timeSignature: form.controls.timeSignature.value,
    barCount: form.controls.barCount.value,
    noteFigures: {
      half: form.controls.figureHalf.value,
      quarter: form.controls.figureQuarter.value,
      eighth: form.controls.figureEighth.value,
      sixteenth: form.controls.figureSixteenth.value,
    },
    includeRests: form.controls.includeRests.value,
    melodicContour: form.controls.melodicContour.value,
    noteRanges: noteRanges().map(({ name, from, to }) => ({
      ...(name ? { name } : {}),
      from,
      to,
    })),
    showPreparationScreen: form.controls.showPreparationScreen.value,
  })
  ```

## Layout

Columna única, sin `p-card` propia (la card la aporta el formulario padre). `display: flex; flex-direction: column; gap: 0`.

Cuatro secciones separadas por un `div.form-section` con `border-top: 1px solid var(--surface-border); padding-top: 20px; margin-top: 20px`.

La primera sección no tiene `border-top`.

`.range-card`: card bordeada por rango, apiladas verticalmente con gap 12px.

`.range-from-to`: fila de dos selects + separador, `display: flex; align-items: flex-end; gap: 8px`.

## Responsive

| Elemento                                  | Móvil (< 480px)                       | Escritorio (≥ 480px) |
| ----------------------------------------- | ------------------------------------- | -------------------- |
| `p-selectbutton` (timeSignature, contour) | fila única, caben las 3 opciones      | fila única           |
| `.figures-row`                            | 2×2 grid                              | fila de 4            |
| `.range-from-to`                          | apila verticalmente (from / → / to)   | fila horizontal      |
| `.range-card__header`                     | flex-wrap, acciones debajo del índice | todo en una fila     |

## Loading state

Mientras `loading()` es `true`: tres `p-skeleton` de 44px de alto ocupan el espacio de los selectores. Al terminar, se muestran los controles. Si falla la carga: `p-toast severity="error"` con key `exercise.sight_reading.scales_load_error`.

## Empty states

- **Sin escala seleccionada**: `p-message severity="info"` con `'exercise.sight_reading.no_scale_selected'`.
- **Escala sin digitaciones**: `p-message severity="warn"` con `'exercise.sight_reading.no_fingerings'` (incluye enlace a la biblioteca: `router.navigate(['/library/scales'])`).
- **Sin rangos**: no es posible — siempre hay mínimo 1 rango (el botón de eliminar está deshabilitado cuando hay 1).

## CSS classes (component-scoped)

```css
.sight-reading-form {
  display: flex;
  flex-direction: column;
}

.form-section {
  padding-top: 20px;
  margin-top: 20px;
  border-top: 1px solid var(--surface-border);
}

.form-section:first-of-type {
  padding-top: 0;
  margin-top: 0;
  border-top: none;
}

.section-title {
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--text-color);
  margin: 0 0 16px 0;
}

.section-hint {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: -8px 0 16px 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}

.field:last-child {
  margin-bottom: 0;
}

.field--inline {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.field--compact {
  margin-bottom: 0;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.field-hint {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 4px 0 0 0;
}

.optional {
  font-weight: 400;
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: none;
  letter-spacing: 0;
  margin-left: 4px;
}

.picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.scale-select {
  flex: 1;
}

.figures-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.figure-check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--text-sm);
  color: var(--text-color);
}

/* ── NoteRange cards ───────────────────────── */

.range-card {
  border: 1px solid var(--surface-border);
  border-radius: 6px;
  padding: 14px 16px;
  margin-bottom: 12px;
}

.range-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.range-card__index {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--surface-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--text-color-secondary);
  flex-shrink: 0;
}

.default-badge {
  font-size: 10px;
}

.range-card__actions {
  margin-left: auto;
  display: flex;
  gap: 2px;
}

.range-card__body {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.range-from-to {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.range-from-to .field--compact {
  flex: 1;
  min-width: 100px;
}

.range-separator {
  font-size: var(--text-base);
  color: var(--text-color-secondary);
  padding-bottom: 6px;
  flex-shrink: 0;
}

.add-range-row {
  margin-top: 4px;
}

@media (max-width: 479px) {
  .figures-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .range-from-to {
    flex-direction: column;
    align-items: stretch;
  }

  .range-separator {
    display: none;
  }

  .picker-row {
    flex-wrap: wrap;
  }

  .scale-select {
    width: 100%;
  }
}
```

## i18n keys

| Key                                                    | Spanish                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `exercise.sight_reading.section.scale`                 | Escala y posición                                                                                      |
| `exercise.sight_reading.field.scale`                   | Escala                                                                                                 |
| `exercise.sight_reading.scale_placeholder`             | Selecciona una escala                                                                                  |
| `exercise.sight_reading.go_to_library`                 | Ir a la biblioteca de escalas                                                                          |
| `exercise.sight_reading.no_scale_selected`             | Selecciona una escala para continuar                                                                   |
| `exercise.sight_reading.field.fingering`               | Digitación (posición en el mástil)                                                                     |
| `exercise.sight_reading.fingering_placeholder`         | Selecciona una digitación                                                                              |
| `exercise.sight_reading.fingering_required_note`       | La digitación es obligatoria — define las notas disponibles                                            |
| `exercise.sight_reading.no_fingerings`                 | Esta escala no tiene digitaciones. Añádelas en la biblioteca de escalas.                               |
| `exercise.sight_reading.scales_load_error`             | Error al cargar las escalas                                                                            |
| `exercise.sight_reading.section.rhythm`                | Configuración rítmica                                                                                  |
| `exercise.sight_reading.field.time_signature`          | Tipo de compás                                                                                         |
| `exercise.sight_reading.field.bar_count`               | Número de compases                                                                                     |
| `exercise.sight_reading.field.note_figures`            | Figuras rítmicas                                                                                       |
| `exercise.sight_reading.figure.half`                   | Blanca                                                                                                 |
| `exercise.sight_reading.figure.quarter`                | Negra                                                                                                  |
| `exercise.sight_reading.figure.eighth`                 | Corchea                                                                                                |
| `exercise.sight_reading.figure.sixteenth`              | Semicorchea                                                                                            |
| `exercise.sight_reading.figures_required`              | Selecciona al menos una figura rítmica                                                                 |
| `exercise.sight_reading.field.include_rests`           | Incluir silencios                                                                                      |
| `exercise.sight_reading.field.melodic_contour`         | Contorno melódico                                                                                      |
| `exercise.sight_reading.contour.stepwise`              | Grados conjuntos                                                                                       |
| `exercise.sight_reading.contour.mixed`                 | Mixto                                                                                                  |
| `exercise.sight_reading.contour.random`                | Aleatorio                                                                                              |
| `exercise.sight_reading.section.note_ranges`           | Rangos de notas                                                                                        |
| `exercise.sight_reading.note_ranges_hint`              | Define uno o varios rangos. El primero se usa por defecto al iniciar sin pantalla de preparación.      |
| `exercise.sight_reading.range.default_badge`           | Por defecto                                                                                            |
| `exercise.sight_reading.range.name`                    | Nombre del rango                                                                                       |
| `exercise.sight_reading.range.from`                    | Nota inicial                                                                                           |
| `exercise.sight_reading.range.to`                      | Nota final                                                                                             |
| `exercise.sight_reading.range.invalid`                 | La nota final debe ser mayor que la inicial                                                            |
| `exercise.sight_reading.add_range`                     | Añadir rango                                                                                           |
| `exercise.sight_reading.section.execution`             | Ejecución                                                                                              |
| `exercise.sight_reading.field.show_preparation_screen` | Mostrar pantalla de preparación                                                                        |
| `exercise.sight_reading.prep_screen_hint.on`           | Antes de cada ejecución aparecerá una pantalla para elegir el rango activo y revisar la configuración. |
| `exercise.sight_reading.prep_screen_hint.off`          | El ejercicio arranca directamente con el primer rango y sin preguntas. Ideal para usuarios avanzados.  |
| `action.move_up`                                       | Subir                                                                                                  |
| `action.move_down`                                     | Bajar                                                                                                  |
| `action.remove`                                        | Eliminar                                                                                               |

## Validation

El formulario padre considera el payload inválido y deshabilita el botón guardar mientras `isValid()` del componente devuelva `false`. Los items correspondientes para `<app-validation-summary>` en el padre:

- `{ key: 'validation.sight_reading.scale_required', fieldId: 'field-sr-scale' }` — cuando `scaleId` es null
- `{ key: 'validation.sight_reading.fingering_required', fieldId: 'field-sr-fingering' }` — cuando `scaleFingerId` es null y hay escala seleccionada
- `{ key: 'validation.sight_reading.figures_required' }` — cuando ninguna figura está activada
- `{ key: 'validation.sight_reading.range_invalid' }` — cuando algún rango tiene `to ≤ from`
