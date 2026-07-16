# SpiderwalkDrillForm

## Metadata

- **Type**: page (contiene un child component reutilizable)
- **Page selector**: `app-library-spiderwalk-drill-form-page`
- **Page file**: `frontend/src/app/infrastructure/library/library-spiderwalk-drill-form-page.component.ts`
- **Form selector**: `app-spiderwalk-drill-form`
- **Form file**: `frontend/src/app/infrastructure/library/spiderwalk-drill-form.component.ts`
- **Route (create)**: `/library/spiderwalk-drills/new`
- **Route (edit)**: `/library/spiderwalk-drills/:id/edit`

## Purpose

Formulario para crear y editar un `SpiderwalkDrill` de la biblioteca: nombre, técnica de ejecución por defecto, y una secuencia explícita y ordenada de Steps (dedo, traste, cuerda, técnica opcional), con un preview en vivo renderizado con AlphaTab. See ADR-0050.

---

## Page component (`app-library-spiderwalk-drill-form-page`)

### State

```ts
drillId = signal<string | null>(null)
drill = signal<SpiderwalkDrill | null>(null)
saving = signal(false)
loading = signal(false)
loadError = signal(false)
spiderwalkDrillService = inject(SpiderwalkDrillService)
router = inject(Router)
route = inject(ActivatedRoute)
messageService = inject(MessageService)
t = inject(TranslateService)
```

### Template (página)

```
p-toast

div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()
    h1.page-title
      @if drillId()  → 'library.spiderwalk_drill.edit_title' | translate
      @else          → 'library.spiderwalk_drill.new_title'  | translate
    // sin botón guardar en el header — está dentro del form child

@if loading()
  div.page-content
    p-skeleton height="56px" styleClass="mb-4"
    p-skeleton height="160px" styleClass="mb-4"
    p-skeleton height="320px"

@else if loadError()
  div.page-content
    p-message severity="error"
      [text]: 'library.spiderwalk_drill.load_error' | translate

@else
  app-spiderwalk-drill-form
    [initialValue]: drill()
    [saving]: saving()
    (formSaved): onSaved($event)
    (cancelled): navigateBack()
```

### Interactions (página)

- **ngOnInit()**:
  - Lee `:id` de la ruta. Si existe: `loading.set(true)`, `SpiderwalkDrillService.getById(id)` → `drill.set(result)`, `drillId.set(id)`, `loading.set(false)`. En error: `loadError.set(true)`, `loading.set(false)`.
  - Si no existe id: nada (modo creación).

- **onSaved(value: SpiderwalkDrillFormValue)**:
  - `saving.set(true)`.
  - Si `drillId()`: `SpiderwalkDrillService.update(drillId(), value)`. Si no: `SpiderwalkDrillService.create(value)`.
  - En éxito: `router.navigate(['/library/spiderwalk-drills'])`.
  - En error: `messageService.add({ severity: 'error', summary: t.instant('library.spiderwalk_drill.save_error') })`. `saving.set(false)`.

- **navigateBack()**: `router.navigate(['/library/spiderwalk-drills'])`.

---

## Form component (`app-spiderwalk-drill-form`)

### Data model

```ts
type ExecutionTechnique = 'hammer_on' | 'pull_off' | 'alternate_picking' | 'free_picking'

interface Step {
  finger: number // 1-4
  fret: number // 1-22 (traste real, valor absoluto)
  string: number // 1-6 (convención de la app: 1 = e aguda, 6 = E grave)
  technique: ExecutionTechnique | null // null = hereda defaultTechnique del drill
}

interface SpiderwalkDrillFormValue {
  name: string
  defaultTechnique: ExecutionTechnique
  steps: Step[]
}
```

### Inputs / Outputs

```ts
@Input() initialValue: SpiderwalkDrill | null = null    // null = modo creación
@Input() saving: boolean = false
@Output() formSaved = new EventEmitter<SpiderwalkDrillFormValue>()
@Output() cancelled = new EventEmitter<void>()
```

### State (form component)

```ts
// Reactive form
form = new FormGroup({
  name: new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(1)],
  }),
})

// Señales para campos no-FormControl
defaultTechnique = signal<ExecutionTechnique>('free_picking')
steps = signal<Step[]>([])
isTouched = signal(false)

// Preview
displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
isPlaying = signal(false)
isMuted = signal(false)
previewLoading = signal(true)   // true hasta que la instancia de AlphaTab está lista
previewError = signal(false)

pendingValidations = computed<ValidationItem[]>(() => {
  if (!isTouched()) return []
  const items: ValidationItem[] = []
  if (!form.controls.name.value?.trim())
    items.push({ key: 'validation.spiderwalk_drill.name_required', fieldId: 'drill-name' })
  if (steps().length === 0)
    items.push({ key: 'validation.spiderwalk_drill.steps_required', fieldId: '' })
  return items
})

canSave = computed(() => form.valid && steps().length > 0)

// Opciones
defaultTechniqueOptions = [
  { value: 'hammer_on',         label: t.instant('library.spiderwalk_drill.technique.hammer_on') },
  { value: 'pull_off',          label: t.instant('library.spiderwalk_drill.technique.pull_off') },
  { value: 'alternate_picking', label: t.instant('library.spiderwalk_drill.technique.alternate_picking') },
  { value: 'free_picking',      label: t.instant('library.spiderwalk_drill.technique.free_picking') },
]

stepTechniqueOptions = [
  { value: null,                 label: t.instant('library.spiderwalk_drill.technique.inherit') },
  ...defaultTechniqueOptions,
]

displayModeOptions = [
  { value: 'tab',      label: t.instant('library.spiderwalk_drill.display.tab') },
  { value: 'score',    label: t.instant('library.spiderwalk_drill.display.score') },
  { value: 'scoretab', label: t.instant('library.spiderwalk_drill.display.scoretab') },
]

// Servicios
t = inject(TranslateService)

// Preview render debounce
private renderDebounceRef: ReturnType<typeof setTimeout> | null = null
private api?: import('@coderline/alphatab').AlphaTabApi
private alphaTabModule?: typeof import('@coderline/alphatab')
```

### Template (form component)

```
div.spiderwalk-drill-form [formGroup]="form"

  // ── Sección 1: Nombre ──────────────────────────────────────────────
  p-card
    header: 'library.spiderwalk_drill.section.name' | translate

    div.form-field
      label.form-label for="drill-name"
        → 'library.spiderwalk_drill.field.name' | translate
      input pInputText id="drill-name"
        formControlName="name"
        style="width:100%"
        [placeholder]: 'library.spiderwalk_drill.field.name_placeholder' | translate
        (blur): isTouched.set(true)
      @if isTouched() && form.controls.name.invalid
        span.error-text
          → 'validation.spiderwalk_drill.name_required' | translate

  // ── Sección 2: Técnica por defecto ──────────────────────────────────
  p-card
    header: 'library.spiderwalk_drill.section.default_technique' | translate

    div.form-field
      label.form-label
        → 'library.spiderwalk_drill.field.default_technique' | translate
      p-selectbutton
        [options]: defaultTechniqueOptions
        optionLabel="label"
        optionValue="value"
        [ngModel]: defaultTechnique()
        [ngModelOptions]: { standalone: true }
        (onChange): setDefaultTechnique($event.value)

  // ── Sección 3: Steps + Preview ──────────────────────────────────────
  p-card
    header: 'library.spiderwalk_drill.section.steps' | translate

    div.steps-preview-grid

      // ── Columna izquierda: editor de steps ──
      div.steps-editor
        @if steps().length === 0
          p.help-text
            → 'library.spiderwalk_drill.field.no_steps' | translate

        div.step-list [cdkDropList] (cdkDropListDropped): onStepDropped($event)
          @for (step of steps(); track $index; let i = $index)
            div.step-row [cdkDrag]
              div.step-drag-handle [cdkDragHandle]
                [attr.aria-label]: 'library.spiderwalk_drill.step.reorder' | translate
                i.pi.pi-bars

              div.step-field
                label.step-field-label
                  → 'library.spiderwalk_drill.step.finger' | translate
                p-inputnumber
                  [ngModel]: step.finger
                  [ngModelOptions]: { standalone: true }
                  [min]="1" [max]="4"
                  [showButtons] buttonLayout="stacked"
                  [step]="1"
                  styleClass="step-input"
                  (onInput): onStepFieldChange(i, 'finger', $event.value)

              div.step-field
                label.step-field-label
                  → 'library.spiderwalk_drill.step.fret' | translate
                p-inputnumber
                  [ngModel]: step.fret
                  [ngModelOptions]: { standalone: true }
                  [min]="1" [max]="22"
                  [showButtons] buttonLayout="stacked"
                  [step]="1"
                  styleClass="step-input"
                  (onInput): onStepFieldChange(i, 'fret', $event.value)

              div.step-field
                label.step-field-label
                  → 'library.spiderwalk_drill.step.string' | translate
                p-inputnumber
                  [ngModel]: step.string
                  [ngModelOptions]: { standalone: true }
                  [min]="1" [max]="6"
                  [showButtons] buttonLayout="stacked"
                  [step]="1"
                  styleClass="step-input"
                  (onInput): onStepFieldChange(i, 'string', $event.value)

              div.step-field.step-field--technique
                label.step-field-label
                  → 'library.spiderwalk_drill.step.technique' | translate
                p-select
                  [options]: stepTechniqueOptions
                  optionLabel="label"
                  optionValue="value"
                  [ngModel]: step.technique
                  [ngModelOptions]: { standalone: true }
                  styleClass="step-technique-select"
                  (onChange): onStepFieldChange(i, 'technique', $event.value)

              p-button [text] severity="secondary" size="small"
                icon="pi pi-copy"
                [ariaLabel]: 'library.spiderwalk_drill.step.duplicate' | translate
                [pTooltip]: 'library.spiderwalk_drill.step.duplicate' | translate
                tooltipPosition="top"
                (onClick): duplicateStep(i)

              p-button [text] severity="secondary" size="small"
                icon="pi pi-times"
                [ariaLabel]: 'library.spiderwalk_drill.step.remove' | translate
                [pTooltip]: 'library.spiderwalk_drill.step.remove' | translate
                tooltipPosition="top"
                (onClick): removeStep(i)

        div.add-step-row
          p-button severity="secondary" [outlined] size="small"
            [label]: 'library.spiderwalk_drill.step.add' | translate
            icon="pi pi-plus"
            (onClick): addStep()

        @if isTouched() && steps().length === 0
          span.error-text
            → 'validation.spiderwalk_drill.steps_required' | translate

      // ── Columna derecha: preview AlphaTab ──
      div.preview-panel
        div.preview-toolbar
          p-selectbutton
            [options]: displayModeOptions
            optionLabel="label"
            optionValue="value"
            [ngModel]: displayMode()
            [ngModelOptions]: { standalone: true }
            (onChange): setDisplayMode($event.value)

          div.preview-toolbar-actions
            p-button [text] size="small"
              [icon]: isPlaying() ? 'pi pi-pause' : 'pi pi-play'
              [ariaLabel]: (isPlaying() ? 'library.spiderwalk_drill.preview.pause' : 'library.spiderwalk_drill.preview.play') | translate
              [pTooltip]: (isPlaying() ? 'library.spiderwalk_drill.preview.pause' : 'library.spiderwalk_drill.preview.play') | translate
              tooltipPosition="top"
              [disabled]: steps().length === 0
              (onClick): togglePlayPause()

            p-button [text] size="small"
              [icon]: isMuted() ? 'pi pi-volume-off' : 'pi pi-volume-up'
              [ariaLabel]: (isMuted() ? 'library.spiderwalk_drill.preview.unmute' : 'library.spiderwalk_drill.preview.mute') | translate
              [pTooltip]: (isMuted() ? 'library.spiderwalk_drill.preview.unmute' : 'library.spiderwalk_drill.preview.mute') | translate
              tooltipPosition="top"
              (onClick): toggleMute()

        @if steps().length === 0
          p-message severity="info"
            [text]: 'library.spiderwalk_drill.preview.empty' | translate
        @else if previewError()
          p-message severity="error"
            [text]: 'library.spiderwalk_drill.preview.error' | translate
        @else
          div #previewContainer.preview-container

  // ── Validación y acciones ──────────────────────────────────────────
  app-validation-summary
    [items]: pendingValidations()
    [visible]: isTouched() && !canSave()

  div.form-actions
    p-button severity="secondary"
      [label]: 'action.cancel' | translate
      (onClick): cancelled.emit()
    span [pTooltip]: pendingValidations()[0]?.key | translate  tooltipPosition="top"
      p-button
        [label]: 'action.save' | translate
        [loading]: saving
        [disabled]: !canSave()
        (onClick): onSave()
```

### Interactions (form component)

- **ngOnInit()**:
  1. Si `initialValue` no es null (edición): `form.patchValue({ name: initialValue.name })`, `defaultTechnique.set(initialValue.defaultTechnique)`, `steps.set([...initialValue.steps])`.
  2. `initAlphaTab()` (asíncrono, ver abajo).

- **initAlphaTab()** — igual patrón que `guitar-pro-execution.component.ts`, pero sin cargar ningún fichero:

  ```ts
  const alphaTab = await import('@coderline/alphatab')
  this.alphaTabModule = alphaTab
  alphaTab.Environment.initializeMain(
    (_settings, nameHint) => new Worker(WORKER_SCRIPT, { type: 'module', name: nameHint }),
    (context) => context.audioWorklet.addModule(WORKLET_SCRIPT),
  )
  const api = new alphaTab.AlphaTabApi(this.previewContainer!.nativeElement, {
    core: { fontDirectory: '/assets/alphatab/font/', useWorkers: true },
    player: {
      playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
      soundFont: '/assets/alphatab/soundfont/sonivox.sf2',
      outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
    },
    display: { staveProfile: alphaTab.StaveProfile.Tab }, // displayMode() por defecto = 'tab'
  })
  this.api = api
  api.error.on(() => this.previewError.set(true))
  api.renderFinished.on(() => this.previewLoading.set(false))
  api.playerStateChanged.on((e) =>
    this.isPlaying.set(e.state === alphaTab.synth.PlayerState.Playing),
  )
  if (steps().length > 0) renderPreview()
  ```

  `WORKER_SCRIPT`/`WORKLET_SCRIPT` son las mismas constantes (`/assets/alphatab/alphaTab.worker.mjs` / `.worklet.mjs`) que en `guitar-pro-execution.component.ts` — reutilizar, no duplicar.

- **buildScore(): Score** — construye la partitura a partir de `steps()` + `defaultTechnique()`. Función pura, no depende de `this.api` (candidata a extraerse a un util compartido con el componente de ejecución de `spiderwalk`, p. ej. `frontend/src/app/infrastructure/shared/spiderwalk-score-builder.ts`, para no duplicar esta lógica entre el formulario y la ejecución):

  ```ts
  const score = new alphaTab.Score()
  score.tempo = 60 // tempo de referencia fijo, ver Pregunta 9 — no es el BPM real de ejecución

  const track = new alphaTab.Track()
  const staff = new alphaTab.Staff()
  staff.stringTuning = alphaTab.Tuning.getDefaultTuningFor(6)! // EADGBE estándar
  track.addStaff(staff)
  score.addTrack(track)

  const masterBar = new alphaTab.MasterBar()
  score.addMasterBar(masterBar)

  const bar = new alphaTab.Bar()
  staff.addBar(bar)

  const voice = new alphaTab.Voice()
  bar.addVoice(voice)

  const stepList = steps()
  let alternatePickToggle: alphaTab.PickStroke = alphaTab.PickStroke.Down
  const notesInOrder: alphaTab.Note[] = []

  for (const step of stepList) {
    const beat = new alphaTab.Beat()
    beat.duration = alphaTab.Duration.Quarter // fijo, ver Pregunta 5 — no configurable por step
    voice.addBeat(beat)

    const note = new alphaTab.Note()
    note.fret = step.fret
    note.string = 7 - step.string // convención inversa: AlphaTab 1 = cuerda más grave, la app usa 1 = e aguda
    beat.addNote(note)
    notesInOrder.push(note)

    const effectiveTechnique = step.technique ?? defaultTechnique()
    if (effectiveTechnique === 'alternate_picking') {
      beat.pickStroke = alternatePickToggle
      alternatePickToggle =
        alternatePickToggle === alphaTab.PickStroke.Down
          ? alphaTab.PickStroke.Up
          : alphaTab.PickStroke.Down
    } else {
      alternatePickToggle = alphaTab.PickStroke.Down // se reinicia al salir de una racha de alternate picking
    }
  }

  // hammer-on/pull-off: la técnica de un step describe la LLEGADA a esa nota
  // desde la anterior, así que el flag se marca en la nota ANTERIOR, no en la
  // propia. El primer step de la lista no puede tener técnica de llegada (no
  // hay nota previa) — se ignora silenciosamente si así estuviera guardado.
  for (let i = 1; i < stepList.length; i++) {
    const technique = stepList[i].technique ?? defaultTechnique()
    if (technique === 'hammer_on' || technique === 'pull_off') {
      notesInOrder[i - 1].isHammerPullOrigin = true
    }
  }

  score.finish(new alphaTab.Settings())
  return score
  ```

- **renderPreview()**:
  - Si `steps().length === 0` → no llama a `renderScore` (el estado vacío ya lo cubre el template).
  - Si no: `this.api?.renderScore(buildScore(), [0])`.
  - Llamada siempre a través de `scheduleRenderPreview()` (debounce), nunca directamente desde los handlers de campo.

- **scheduleRenderPreview()**:
  - `if (renderDebounceRef) clearTimeout(renderDebounceRef)`.
  - `renderDebounceRef = setTimeout(() => renderPreview(), 300)`.

- **addStep()**:
  - Si `steps().length === 0`: nuevo step `{ finger: 1, fret: 1, string: 6, technique: null }`.
  - Si no: a partir del último step de la lista — `{ finger: (last.finger % 4) + 1, fret: last.fret + 1, string: last.string, technique: null }`.
  - `steps.update(s => [...s, newStep])`. `isTouched.set(true)`. `scheduleRenderPreview()`.

- **duplicateStep(index: number)**:
  - Inserta una copia exacta de `steps()[index]` justo después de esa posición.
  - `isTouched.set(true)`. `scheduleRenderPreview()`.

- **removeStep(index: number)**:
  - `steps.update(s => s.filter((_, i) => i !== index))`.
  - `isTouched.set(true)`. `scheduleRenderPreview()`.

- **onStepFieldChange(index, field, value)**:
  - Actualiza el campo correspondiente del step en `index` (inmutable: nuevo array con el step reemplazado).
  - `isTouched.set(true)`. `scheduleRenderPreview()`.

- **onStepDropped(event: CdkDragDrop<Step[]>)**:
  - `steps.update(s => { const copy = [...s]; moveItemInArray(copy, event.previousIndex, event.currentIndex); return copy })`.
  - `isTouched.set(true)`. `scheduleRenderPreview()`.

- **setDefaultTechnique(value: ExecutionTechnique)**:
  - `defaultTechnique.set(value)`. `isTouched.set(true)`. `scheduleRenderPreview()` (afecta a los steps sin override propio).

- **setDisplayMode(mode: 'score'|'tab'|'scoretab')**:
  - `displayMode.set(mode)`.
  - `if (!this.api) return`.
  - `this.api.settings.display.staveProfile = { tab: alphaTab.StaveProfile.Tab, score: alphaTab.StaveProfile.Score, scoretab: alphaTab.StaveProfile.ScoreTab }[mode]`.
  - `this.api.updateSettings()`. `this.api.render()`.

- **togglePlayPause()**: `this.api?.playPause()`.

- **toggleMute()**:
  - `isMuted.update(v => !v)`.
  - `if (this.api) this.api.masterVolume = this.isMuted() ? 0 : 1`.

- **onSave()**:
  - `isTouched.set(true)`.
  - Si `!canSave()` → return.
  - Construye `SpiderwalkDrillFormValue`:
    ```ts
    {
      name: form.controls.name.value.trim(),
      defaultTechnique: defaultTechnique(),
      steps: steps(),
    }
    ```
  - `formSaved.emit(value)`.

- **ngOnDestroy()**: `if (renderDebounceRef) clearTimeout(renderDebounceRef)`. `this.api?.destroy()`.

---

## Layout

### Página

Columna única. `max-width: 640px; margin: 0 auto; padding: 0 0 48px 0` — igual que `degrees-drill-form` (solo la Sección 3 rompe este ancho, ver abajo).

### Sticky header

`position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`.

Flex row, `justify-content: space-between; align-items: center; padding: 12px 24px; gap: 16px`.

### Form

`display: flex; flex-direction: column; gap: 20px; padding: 24px`.

### Sección 3 — grid editor + preview

`.steps-preview-grid`: `display: grid; grid-template-columns: 1fr; gap: 24px` por defecto (móvil/tablet); a partir de `1024px` (breakpoint `lg` de `DESIGN.md`, más ancho que el `768px` estándar porque el editor+preview necesitan más espacio horizontal cada uno): `grid-template-columns: 1.2fr 1fr` — editor ligeramente más ancho que el preview.

Esta sección, al necesitar más ancho, hace que **el `p-card` que la contiene** (no la página entera) tenga `max-width: none; width: 100%` dentro de un contenedor de página con `max-width: 960px` (más ancho que los 640px de `degrees-drill-form`, para dar cabida a las dos columnas) — las Secciones 1 y 2 se quedan centradas dentro de ese mismo ancho de 960px sin problema, ya que su contenido es estrecho.

## Responsive

| Elemento                 | Móvil (< 768px)                                        | Tablet (768–1023px)          | Escritorio (≥ 1024px)                            |
| ------------------------ | ------------------------------------------------------ | ---------------------------- | ------------------------------------------------ |
| `.page-content`          | `max-width: 100%; padding: 0 0 32px`                   | igual que móvil              | `max-width: 960px; padding: 0 0 48px`            |
| `.spiderwalk-drill-form` | `padding: 16px`                                        | `padding: 24px`              | `padding: 24px`                                  |
| `.steps-preview-grid`    | `grid-template-columns: 1fr` (apilado, editor arriba)  | `grid-template-columns: 1fr` | `grid-template-columns: 1.2fr 1fr`               |
| `.step-row`              | `flex-wrap: wrap`                                      | `flex-wrap: wrap`            | `flex-wrap: nowrap`                              |
| `.form-actions`          | `flex-direction: column-reverse; align-items: stretch` | igual que escritorio         | `flex-direction: row; justify-content: flex-end` |

## Loading state

En edición: mientras carga el drill, la página muestra tres `p-skeleton` (56px, 160px, 320px — el último cubre el hueco del editor+preview). Si falla la carga: `p-message severity="error"` con `'library.spiderwalk_drill.load_error'`.

Mientras se inicializa la instancia de AlphaTab (`previewLoading()`): el `.preview-container` muestra un `p-progressspinner` centrado, superpuesto sobre el contenedor (la instancia de AlphaTab necesita el elemento DOM montado antes de poder inicializarse, así que el contenedor siempre está presente, solo se superpone el spinner mientras `previewLoading()` es true).

## Empty states

- **Sin steps**: el editor muestra `p.help-text → 'library.spiderwalk_drill.field.no_steps'` en vez de la lista, y el panel de preview muestra `p-message severity="info" → 'library.spiderwalk_drill.preview.empty'` en vez de intentar renderizar (nunca se llama a `renderScore()` con una partitura vacía).
- **Error de renderizado del preview** (`previewError()`): `p-message severity="error" → 'library.spiderwalk_drill.preview.error'` en el panel de preview, en vez del contenedor de AlphaTab.

## CSS classes (component-scoped — `spiderwalk-drill-form.component.ts`)

```css
.spiderwalk-drill-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.steps-preview-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

.steps-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.step-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.step-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  flex-wrap: wrap;
}

.step-drag-handle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 36px;
  color: var(--text-color-secondary);
  cursor: grab;
}

.step-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.step-field-label {
  font-size: var(--text-xs);
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.step-input {
  width: 90px;
}

.step-field--technique {
  min-width: 160px;
}

.step-technique-select {
  width: 160px;
}

.add-step-row {
  display: flex;
  margin-top: 4px;
}

.preview-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid var(--surface-border);
  border-radius: 8px;
  background: var(--surface-card);
  padding: 16px;
}

.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.preview-toolbar-actions {
  display: flex;
  gap: 4px;
}

.preview-container {
  position: relative;
  min-height: 200px;
  overflow-x: auto;
  background: #fff;
  border-radius: 4px;
}

.help-text {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
  margin: 0;
  font-style: italic;
}

.error-text {
  color: var(--danger-color);
  font-size: var(--text-sm);
  margin-top: 2px;
}

.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--surface-border);
}

@media (max-width: 1023px) {
  .steps-preview-grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 1024px) {
  .steps-preview-grid {
    grid-template-columns: 1.2fr 1fr;
  }

  .step-row {
    flex-wrap: nowrap;
  }
}

@media (max-width: 767px) {
  .spiderwalk-drill-form {
    padding: 16px;
  }

  .form-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
```

CSS de la página (`library-spiderwalk-drill-form-page.component.ts`):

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
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 700;
  flex: 1;
}

.page-content {
  max-width: 960px;
  margin: 0 auto;
  padding: 0 0 48px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 0 0 32px;
  }
}
```

## i18n keys

| Key                                                    | Spanish                                        |
| ------------------------------------------------------ | ---------------------------------------------- |
| `library.spiderwalk_drill.new_title`                   | Nuevo spiderwalk                               |
| `library.spiderwalk_drill.edit_title`                  | Editar spiderwalk                              |
| `library.spiderwalk_drill.load_error`                  | Error al cargar el drill                       |
| `library.spiderwalk_drill.save_error`                  | Error al guardar el drill                      |
| `library.spiderwalk_drill.section.name`                | Nombre                                         |
| `library.spiderwalk_drill.section.default_technique`   | Técnica por defecto                            |
| `library.spiderwalk_drill.section.steps`               | Steps                                          |
| `library.spiderwalk_drill.field.name`                  | Nombre                                         |
| `library.spiderwalk_drill.field.name_placeholder`      | Ej: Araña cromática 1-4                        |
| `library.spiderwalk_drill.field.default_technique`     | Técnica por defecto                            |
| `library.spiderwalk_drill.field.no_steps`              | Añade al menos un step para definir el patrón. |
| `library.spiderwalk_drill.technique.hammer_on`         | Hammer-on                                      |
| `library.spiderwalk_drill.technique.pull_off`          | Pull-off                                       |
| `library.spiderwalk_drill.technique.alternate_picking` | Alternate picking                              |
| `library.spiderwalk_drill.technique.free_picking`      | Picado libre                                   |
| `library.spiderwalk_drill.technique.inherit`           | Por defecto del drill                          |
| `library.spiderwalk_drill.display.tab`                 | Tablatura                                      |
| `library.spiderwalk_drill.display.score`               | Pentagrama                                     |
| `library.spiderwalk_drill.display.scoretab`            | Ambos                                          |
| `library.spiderwalk_drill.step.finger`                 | Dedo                                           |
| `library.spiderwalk_drill.step.fret`                   | Traste                                         |
| `library.spiderwalk_drill.step.string`                 | Cuerda                                         |
| `library.spiderwalk_drill.step.technique`              | Técnica                                        |
| `library.spiderwalk_drill.step.reorder`                | Arrastrar para reordenar                       |
| `library.spiderwalk_drill.step.duplicate`              | Duplicar step                                  |
| `library.spiderwalk_drill.step.remove`                 | Eliminar step                                  |
| `library.spiderwalk_drill.step.add`                    | Añadir step                                    |
| `library.spiderwalk_drill.preview.play`                | Reproducir                                     |
| `library.spiderwalk_drill.preview.pause`               | Pausar                                         |
| `library.spiderwalk_drill.preview.mute`                | Silenciar                                      |
| `library.spiderwalk_drill.preview.unmute`              | Activar sonido                                 |
| `library.spiderwalk_drill.preview.empty`               | Añade steps para ver el preview                |
| `library.spiderwalk_drill.preview.error`               | Error al renderizar el preview                 |
| `validation.spiderwalk_drill.name_required`            | El nombre es obligatorio                       |
| `validation.spiderwalk_drill.steps_required`           | Añade al menos un step                         |
| `action.save`                                          | Guardar                                        |
| `action.cancel`                                        | Cancelar                                       |
| `action.back`                                          | Volver                                         |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

| Key                                          | fieldId      | Condición                    |
| -------------------------------------------- | ------------ | ---------------------------- |
| `validation.spiderwalk_drill.name_required`  | `drill-name` | `form.controls.name.invalid` |
| `validation.spiderwalk_drill.steps_required` | —            | `steps().length === 0`       |

El botón "Guardar" está deshabilitado mientras `!canSave()`. El error de steps se muestra también inline bajo la lista de steps (ver template).
