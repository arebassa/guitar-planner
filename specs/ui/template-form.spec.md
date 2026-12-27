# Template Form Page

## Metadata

- **Type**: page
- **Selector**: `app-template-form-page`
- **File**: `frontend/src/app/infrastructure/templates/template-form-page.component.ts`
- **Route (create)**: `/templates/new`
- **Route (edit)**: `/templates/:id/edit`

## Purpose

Página independiente para crear y editar una Practice Template y sus Blocks. Navega a `/templates` al guardar o cancelar.

> **Cambio arquitectónico**: el formulario pasa de ser un componente embebido en `templates-page` (con `@Input`/`@Output`) a ser una página con su propia ruta, sticky header y navegación interna — igual que los formularios de ejercicios. `templates-page.component.ts` ya no embebe el form: el botón "Nueva plantilla" navega a `/templates/new`.

## State

Signals:

- `templateId = signal<string | null>(null)` — null en create, id en edit
- `isEditMode = computed(() => templateId() !== null)`
- `loading = signal(false)`
- `loadError = signal(false)`
- `isTouched = signal(false)`
- `blocks = signal<BlockDraft[]>([])`
- `blocksDirty = signal(false)`
- `showExercisePicker = signal(false)`
- `pickingForBlockOrder = signal<number | null>(null)`
- `distributionStep = signal<number>(5)`
- `distributionError = signal<string | null>(null)`
- `totalDurationSignal = signal<number | null>(null)` — espejo de `totalDurationMinutes` para que los computeds reactivos se re-evalúen; null si el campo está vacío

NgModel fields (template-driven form via `NgForm`):

- `name: string`
- `description: string` — rich text (Quill)
- `totalDurationMinutes: number | null` — default null (campo opcional en la UI); en cada `(ngModelChange)` se llama `onTotalDurationChange($event)`
- `restBetweenExercises: boolean` — default true
- `restDurationSeconds: number` — default 30
- `longRestEveryNExercises: number | null` — default null
- `longRestDurationSeconds: number | null` — default null; field below it, hint `template.long_rest_hint` (ADR-0084)
- `preStartCountdownSeconds: number` — default 0 (disabled), range 0–10 (issue #386, ADR-0049)

Computeds:

- `hasTotalDuration = computed(() => !!totalDurationSignal() && totalDurationSignal()! > 0)`
- `derivedTotalSeconds = computed(() => blocks().filter(b => b.durationMode === 'fixed').reduce((s, b) => s + (b.durationSeconds || 0), 0))`
- `allBlocksFixed = computed(() => blocks().length > 0 && blocks().every(b => b.durationMode === 'fixed'))`
- `totalPercent = computed(() => { const totalSec = (totalDurationSignal() || 0) * 60; if (!totalSec) return 0; return blocks().reduce((sum, b) => b.durationMode === 'fixed' ? sum + (b.durationSeconds || 0) / totalSec * 100 : sum + (b.durationPercent || 0), 0) })`
- `percentageOk = computed(() => Math.round(totalPercent()) === 100)`
- `remainingPercent = computed(() => { const totalSec = (totalDurationSignal() || 0) * 60; if (!totalSec) return 100; const fixedPct = blocks().filter(b => b.durationMode === 'fixed').reduce((s, b) => s + (b.durationSeconds || 0) / totalSec * 100, 0); return 100 - fixedPct })`
- `percentBlocks = computed(() => blocks().filter(b => b.durationMode === 'percent'))`
- `canSave = computed(() => name.trim().length > 0 && blocks().length > 0 && blocksValid() && (hasTotalDuration() ? percentageOk() : allBlocksFixed() && derivedTotalSeconds() > 0))`
- `pendingValidations: ValidationItem[]` — getter (see Validation section)

```ts
interface BlockDraft {
  mode: 'category' | 'pinned'
  durationMode: 'percent' | 'fixed'
  categoryId: string
  exerciseId: string | null
  exerciseName: string | null
  durationPercent: number // set when durationMode === 'percent'; 0 otherwise
  durationSeconds: number | null // set when durationMode === 'fixed'; null otherwise
  minExercises: number // category mode only
  maxExercises: number // category mode only
  inheritSubcategories: boolean // category mode only
  order: number
}
```

Helper getters (not signals — computed on the fly from `block.durationSeconds`):

- `getMinutes(block: BlockDraft): number` → `Math.floor((block.durationSeconds || 0) / 60)`
- `getSeconds(block: BlockDraft): number` → `(block.durationSeconds || 0) % 60`
- `formatDerived(seconds: number): string` → formats as `H:MM:SS` if ≥ 3600 s, else `M:SS`

Injected services:

- `categoryService = inject(CategoryService)`
- `templateService = inject(TemplateService)`
- `translateService = inject(TranslateService)`
- `router = inject(Router)`
- `route = inject(ActivatedRoute)`
- `messageService = inject(MessageService)`

CDK imports required:

- `DragDropModule` from `@angular/cdk/drag-drop`
- `moveItemInArray` from `@angular/cdk/drag-drop`

## Template

```
p-toast

// ── Sticky header ───────────────────────────────────────────────
div.sticky-header
  div.sticky-header__bar
    p-button [text] icon="pi pi-arrow-left"
      [ariaLabel]: 'action.back' | translate
      (onClick): navigateBack()

    h1
      @if isEditMode()  → name || ('template.edit' | translate)
      @else             → 'template.new' | translate

    @if loading()
      p-skeleton width="80px" height="36px"
    @else
      span [pTooltip]: firstValidationMsg  tooltipPosition="top"
        p-button
          [label]: 'action.save' | translate
          [disabled]: !canSave()
          (onClick): submit()

  @if isTouched() && !canSave()
    div.validation-bar
      app-validation-summary [items]: pendingValidations()

// ── Loading / error states ──────────────────────────────────────
@if loading()
  div.page-content
    p-skeleton height="180px" styleClass="w-full"
    p-skeleton height="120px" styleClass="w-full"

@if loadError()
  div.page-content
    p-message severity="error"
      [text]: 'template.load_error' | translate

// ── Form content ────────────────────────────────────────────────
@if !loading() && !loadError()
  div.page-content

    form [name]="'templateForm'"

      // ── Section: basic info ────────────────────────────────
      p-card
        header: 'template.section.basic' | translate

        div.field
          label [for]="'field-tpl-name'"  i18n: 'template.name'
          input pInputText
            id: 'field-tpl-name'
            [(ngModel)]: name
            name: 'name'
            required
            style: width 100%
            (ngModelChange): isTouched.set(true)

        div.field
          label  i18n: 'template.description'
          p-editor [(ngModel)]="description" name="description"
            [style]: { height: '110px' }

        div.field
          label [for]="'field-tpl-duration'"  i18n: 'template.total_duration'
          p-inputnumber
            [(ngModel)]: totalDurationMinutes
            name: 'totalDurationMinutes'
            inputId: 'field-tpl-duration'
            [min]: 1
            [placeholder]: 'template.total_duration_placeholder' | translate
            (ngModelChange): onTotalDurationChange($event)

          // Derived total hint — shown only when no explicit total is set
          @if (!hasTotalDuration() && derivedTotalSeconds() > 0)
            span.derived-total-hint
              → 'template.derived_total' | translate  ': '  formatDerived(derivedTotalSeconds())

      // ── Section: rest ──────────────────────────────────────
      p-card
        header: 'template.section.rest' | translate

        div.field.field--inline
          p-checkbox
            [(ngModel)]: restBetweenExercises
            name: 'restBetweenExercises'
            [binary]: true
            inputId: 'restToggle'
          label [for]="'restToggle'"  i18n: 'template.rest_between'

        @if (restBetweenExercises)
          div.rest-fields-row
            div.field.field--compact
              label  i18n: 'template.rest_duration'
              p-inputnumber
                [(ngModel)]: restDurationSeconds
                name: 'restDurationSeconds'
                [min]: 0
                [inputStyle]: { width: '80px' }

            div.field.field--compact
              label  i18n: 'template.long_rest_every'
              p-inputnumber
                [(ngModel)]: longRestEveryNExercises
                name: 'longRestEveryNExercises'
                [min]: 1
                [inputStyle]: { width: '80px' }

        div.field
          label  i18n: 'template.pre_start_countdown'
          p-inputnumber
            [(ngModel)]: preStartCountdownSeconds
            name: 'preStartCountdownSeconds'
            [min]: 0
            [max]: 10
          span.derived-total-hint  i18n: 'template.pre_start_countdown_hint'

      // ── Section: blocks ────────────────────────────────────
      p-card
        header: 'template.blocks' | translate

        // Indicador total % — solo cuando hay duración total seteada
        @if (hasTotalDuration() && blocks().length > 0)
          div.percent-status [class.error]="!percentageOk()"
            i18n: 'template.total_percent'  ': '  (totalPercent() | number:'1.0-1')  '%'
            @if (!percentageOk())
              span.percent-error-msg  ' — '  i18n: 'template.percent_must_be_100'

        // Fila de distribución (solo cuando hay duración y ≥ 1 bloque en %)
        @if (hasTotalDuration() && percentBlocks().length >= 1)
          div.distribution-row
            p-button type="button" size="small" severity="secondary" [outlined]
              [label]: 'template.distribute.uniform' | translate
              (onClick): distributeUniform()

            div.distribution-step-group
              p-inputnumber
                [ngModel]: distributionStep()
                [ngModelOptions]: { standalone: true }
                [min]: 1
                [max]: 50
                [inputStyle]: { width: '52px' }
                suffix: '%'
                (ngModelChange): onStepChange($event)

              p-button type="button" size="small" severity="secondary" [outlined]
                [label]: 'template.distribute.incremental' | translate
                icon: 'pi pi-arrow-up'
                (onClick): distributeIncremental()

              p-button type="button" size="small" severity="secondary" [outlined]
                [label]: 'template.distribute.decremental' | translate
                icon: 'pi pi-arrow-down'
                (onClick): distributeDecremental()

            @if distributionError()
              span.distribution-error
                → distributionError()! | translate

        // Lista de bloques (CDK drop list)
        div.block-list
          [cdkDropList]
          (cdkDropListDropped): onDrop($event)

          @for (block of blocks(); track block.order)
            div.block-row [cdkDrag]

              // Grip handle
              div.block-drag-handle [cdkDragHandle]
                i.pi.pi-bars

              // Selection mode toggle — category vs pinned
              div.block-mode-toggle
                p-button type="button" size="small"
                  icon: 'pi pi-tags'
                  [pTooltip]: 'template.block.mode.category' | translate
                  tooltipPosition: 'top'
                  [severity]: block.mode === 'category' ? 'primary' : 'secondary'
                  [outlined]: block.mode !== 'category'
                  (onClick): setBlockMode(block, 'category')

                p-button type="button" size="small"
                  icon: 'pi pi-thumbtack'
                  [pTooltip]: 'template.block.mode.pinned' | translate
                  tooltipPosition: 'top'
                  [severity]: block.mode === 'pinned' ? 'primary' : 'secondary'
                  [outlined]: block.mode !== 'pinned'
                  (onClick): setBlockMode(block, 'pinned')

              // ── Category mode fields (inline) ─────────────
              @if (block.mode === 'category')
                div.block-fields-inline

                  p-select
                    [(ngModel)]: block.categoryId
                    [name]="'catId_' + block.order"
                    [options]: categoryOptions
                    optionValue: 'value'
                    optionLabel: 'label'
                    [placeholder]: 'template.block.category_placeholder' | translate
                    styleClass: 'block-select'

                  // Duration mode toggle — % vs fixed
                  // % button disabled when no total duration is set
                  div.duration-mode-toggle
                    p-button type="button" size="small"
                      label: '%'
                      [pTooltip]: 'template.block.duration_mode.percent' | translate
                      tooltipPosition: 'top'
                      [severity]: block.durationMode === 'percent' ? 'primary' : 'secondary'
                      [outlined]: block.durationMode !== 'percent'
                      [disabled]: !hasTotalDuration()
                      (onClick): setBlockDurationMode(block, 'percent')

                    p-button type="button" size="small"
                      icon: 'pi pi-clock'
                      [pTooltip]: 'template.block.duration_mode.fixed' | translate
                      tooltipPosition: 'top'
                      [severity]: block.durationMode === 'fixed' ? 'primary' : 'secondary'
                      [outlined]: block.durationMode !== 'fixed'
                      (onClick): setBlockDurationMode(block, 'fixed')

                  // Duration inputs — conditional on durationMode
                  @if (block.durationMode === 'percent')
                    p-inputnumber
                      [ngModel]: block.durationPercent
                      [name]="'pct_' + block.order"
                      [min]: 0
                      [max]: 100
                      suffix: '%'
                      [inputStyle]: { width: '68px' }
                      [pTooltip]: 'template.block.duration_percent' | translate
                      tooltipPosition: 'top'
                      (ngModelChange): onPercentChange(block, $event)

                  @if (block.durationMode === 'fixed')
                    div.duration-fixed-inputs
                      p-inputnumber
                        [ngModel]: getMinutes(block)
                        [name]="'min_dur_' + block.order"
                        [min]: 0
                        [max]: 999
                        [inputStyle]: { width: '52px' }
                        [pTooltip]: 'template.block.duration_minutes' | translate
                        tooltipPosition: 'top'
                        (ngModelChange): onDurationChange(block, $event, getSeconds(block))
                      span.duration-separator  :
                      p-inputnumber
                        [ngModel]: getSeconds(block)
                        [name]="'sec_dur_' + block.order"
                        [min]: 0
                        [max]: 59
                        [inputStyle]: { width: '44px' }
                        [pTooltip]: 'template.block.duration_seconds' | translate
                        tooltipPosition: 'top'
                        (ngModelChange): onDurationChange(block, getMinutes(block), $event)

                  p-inputnumber
                    [(ngModel)]: block.minExercises
                    [name]="'min_' + block.order"
                    [min]: 1
                    [inputStyle]: { width: '52px' }
                    [pTooltip]: 'template.block.min' | translate
                    tooltipPosition: 'top'

                  p-inputnumber
                    [(ngModel)]: block.maxExercises
                    [name]="'max_' + block.order"
                    [min]: 1
                    [inputStyle]: { width: '52px' }
                    [pTooltip]: 'template.block.max' | translate
                    tooltipPosition: 'top'

                  p-checkbox
                    [(ngModel)]: block.inheritSubcategories
                    [name]="'inherit_' + block.order"
                    [binary]: true
                    [inputId]="'inherit_' + block.order"
                    [pTooltip]: 'template.block.inherit_subcategories' | translate
                    tooltipPosition: 'top'

              // ── Pinned mode fields (inline) ───────────────
              @if (block.mode === 'pinned')
                div.block-fields-inline

                  @if (block.exerciseId)
                    span.pinned-chip
                      span.pinned-chip__name  {{ block.exerciseName }}
                      p-button [text] icon="pi pi-times" size="small" severity="secondary"
                        [ariaLabel]: 'action.clear' | translate
                        (onClick): clearPinnedExercise(block)
                  @else
                    span.pinned-placeholder
                      i18n: 'template.block.no_exercise_selected'

                  p-button type="button" size="small" severity="secondary" [outlined]
                    [label]: (block.exerciseId ? 'action.change' : 'template.block.select_exercise') | translate
                    (onClick): openExercisePicker(block.order)

                  // Variation selector (issue #545, ADR-0075)
                  @if (block.exerciseId)
                    p-select.block-variation-select
                      [(ngModel)]: block.variationId
                      [name]: 'variation_' + block.order
                      [options]: [{ value: null, label: 'template.block.base_exercise' }, ...accepted non-archived Variations]
                      [placeholder]: block.variationId ? 'template.block.variation_unavailable' : 'template.block.base_exercise'
                      [ariaLabel]: 'template.block.variation' | translate
                      (ngModelChange): blocksDirty.set(true)

                  // Duration mode toggle — % vs fixed
                  div.duration-mode-toggle
                    p-button type="button" size="small"
                      label: '%'
                      [pTooltip]: 'template.block.duration_mode.percent' | translate
                      tooltipPosition: 'top'
                      [severity]: block.durationMode === 'percent' ? 'primary' : 'secondary'
                      [outlined]: block.durationMode !== 'percent'
                      [disabled]: !hasTotalDuration()
                      (onClick): setBlockDurationMode(block, 'percent')

                    p-button type="button" size="small"
                      icon: 'pi pi-clock'
                      [pTooltip]: 'template.block.duration_mode.fixed' | translate
                      tooltipPosition: 'top'
                      [severity]: block.durationMode === 'fixed' ? 'primary' : 'secondary'
                      [outlined]: block.durationMode !== 'fixed'
                      (onClick): setBlockDurationMode(block, 'fixed')

                  @if (block.durationMode === 'percent')
                    p-inputnumber
                      [ngModel]: block.durationPercent
                      [name]="'pct_pinned_' + block.order"
                      [min]: 0
                      [max]: 100
                      suffix: '%'
                      [inputStyle]: { width: '68px' }
                      [pTooltip]: 'template.block.duration_percent' | translate
                      tooltipPosition: 'top'
                      (ngModelChange): onPercentChange(block, $event)

                  @if (block.durationMode === 'fixed')
                    div.duration-fixed-inputs
                      p-inputnumber
                        [ngModel]: getMinutes(block)
                        [name]="'min_dur_pinned_' + block.order"
                        [min]: 0
                        [max]: 999
                        [inputStyle]: { width: '52px' }
                        [pTooltip]: 'template.block.duration_minutes' | translate
                        tooltipPosition: 'top'
                        (ngModelChange): onDurationChange(block, $event, getSeconds(block))
                      span.duration-separator  :
                      p-inputnumber
                        [ngModel]: getSeconds(block)
                        [name]="'sec_dur_pinned_' + block.order"
                        [min]: 0
                        [max]: 59
                        [inputStyle]: { width: '44px' }
                        [pTooltip]: 'template.block.duration_seconds' | translate
                        tooltipPosition: 'top'
                        (ngModelChange): onDurationChange(block, getMinutes(block), $event)

              // Remove button — icon only, far right
              p-button type="button" [text] severity="danger" icon="pi pi-times"
                [ariaLabel]: 'template.block.remove' | translate
                [pTooltip]: 'template.block.remove' | translate
                tooltipPosition: 'top'
                size: 'small'
                (onClick): removeBlock(block.order)

        // Añadir bloque
        div.add-block-row
          p-button type="button"
            [label]: 'template.add_block' | translate
            icon: 'pi pi-plus'
            severity: 'secondary'
            [outlined]
            size: 'small'
            (onClick): addBlock()

// ── Exercise picker dialog ───────────────────────────────────────
app-exercise-picker-dialog
  [visible]: showExercisePicker()
  (visibleChange): showExercisePicker.set($event)
  (exerciseSelected): onExerciseSelected($event)
```

## Interactions

- **`ngOnInit()`**: reads `:id` from route. If present: `templateId.set(id)`, calls `loadTemplate(id)`. Always loads categories via `categoryService.getAll()` → builds `categoryOptions`.

- **`loadTemplate(id)`**:
  - `loading.set(true)`, `loadError.set(false)`.
  - `templateService.getOne(id)` → pre-fills all ngModel fields, calls `totalDurationSignal.set(totalDurationMinutes)`, reconstructs `blocks` signal.
  - On error: `loadError.set(true)`.
  - `loading.set(false)` (finally).

- **`navigateBack()`**: `router.navigate(['/templates'])`.

- **`onTotalDurationChange(value: number | null)`**:

  ```ts
  const prev = totalDurationSignal()
  totalDurationMinutes = value
  totalDurationSignal.set(value)
  isTouched.set(true)
  distributionError.set(null)

  // If total was cleared and there were % blocks → auto-convert to fixed
  if (!value && prev && prev > 0) {
    const prevTotalSec = prev * 60
    const updated = this.blocks().map((b) => {
      if (b.durationMode !== 'percent') return b
      return {
        ...b,
        durationMode: 'fixed' as const,
        durationSeconds: Math.round((b.durationPercent / 100) * prevTotalSec),
        durationPercent: 0,
      }
    })
    this.blocks.set(updated)
    this.blocksDirty.set(true)
  }
  ```

- **`addBlock()`**: appends `BlockDraft` with:
  - `mode: 'category'`
  - `durationMode: hasTotalDuration() ? 'percent' : 'fixed'`
  - `durationPercent: 0`, `durationSeconds: hasTotalDuration() ? null : 120`
  - First `categoryId`, `minExercises: 1`, `maxExercises: 5`, `inheritSubcategories: true`
  - `order: blocks().length + 1`
  - Sets `blocksDirty.set(true)`.

- **`removeBlock(order)`**: removes block, re-indexes `order` from 1. Sets `blocksDirty.set(true)`.

- **`setBlockMode(block, mode)`**: no-op if mode unchanged. If switching to `pinned`: `block.exerciseId = null`, `block.exerciseName = null`, `block.variationId = null`. If switching to `category`: `block.categoryId` = first category id, resets min/max/inherit. Calls `blocks.update(arr => [...arr])`. Sets `blocksDirty.set(true)`.

- **`setBlockDurationMode(block, mode)`**: no-op if mode unchanged or if `mode === 'percent' && !hasTotalDuration()`.

  ```ts
  block.durationMode = mode
  if (mode === 'fixed') {
    block.durationSeconds = 120 // 2:00 default
    block.durationPercent = 0
  } else {
    block.durationPercent = 0
    block.durationSeconds = null
  }
  this.blocks.update((arr) => [...arr])
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`onPercentChange(block, value)`**:

  ```ts
  block.durationPercent = value ?? 0
  this.blocks.update((arr) => [...arr])
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`onDurationChange(block, minutes, seconds)`**:

  ```ts
  const totalSec = (minutes ?? 0) * 60 + (seconds ?? 0)
  block.durationSeconds = Math.max(1, totalSec)
  this.blocks.update((arr) => [...arr])
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`onStepChange(value)`**: `distributionStep.set(value ?? 1); distributionError.set(null)`.

- **`onDrop(event: CdkDragDrop<BlockDraft[]>)`**:

  ```ts
  const updated = [...this.blocks()]
  moveItemInArray(updated, event.previousIndex, event.currentIndex)
  updated.forEach((b, i) => (b.order = i + 1))
  this.blocks.set(updated)
  this.blocksDirty.set(true)
  ```

- **`distributeUniform()`**: distributes `Math.round(remainingPercent())` among all `percent` blocks.

  ```ts
  const pBlocks = this.percentBlocks()
  const n = pBlocks.length
  if (n === 0) return
  const remaining = Math.round(this.remainingPercent())
  const base = Math.floor(remaining / n),
    rem = remaining - base * n
  const updated = this.blocks().map((b) => {
    if (b.durationMode !== 'percent') return b
    const idx = pBlocks.indexOf(b)
    return { ...b, durationPercent: idx === n - 1 ? base + rem : base }
  })
  this.blocks.set(updated)
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`distributeIncremental()`** — ascending (first % block = smallest):

  ```ts
  const pBlocks = this.percentBlocks()
  const n = pBlocks.length,
    s = this.distributionStep()
  const remaining = Math.round(this.remainingPercent())
  const x = Math.floor((remaining - (s * n * (n - 1)) / 2) / n)
  if (x < 1) {
    this.distributionError.set('template.distribute.step_invalid')
    return
  }
  const values = Array.from({ length: n }, (_, i) => x + i * s)
  values[n - 1] += remaining - values.reduce((a, v) => a + v, 0)
  let pIdx = 0
  const updated = this.blocks().map((b) =>
    b.durationMode === 'percent' ? { ...b, durationPercent: values[pIdx++] } : b,
  )
  this.blocks.set(updated)
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`distributeDecremental()`** — descending (first % block = largest):

  ```ts
  const pBlocks = this.percentBlocks()
  const n = pBlocks.length,
    s = this.distributionStep()
  const remaining = Math.round(this.remainingPercent())
  const x = Math.floor((remaining - (s * n * (n - 1)) / 2) / n)
  if (x < 1) {
    this.distributionError.set('template.distribute.step_invalid')
    return
  }
  const values = Array.from({ length: n }, (_, i) => x + (n - 1 - i) * s)
  values[n - 1] += remaining - values.reduce((a, v) => a + v, 0)
  let pIdx = 0
  const updated = this.blocks().map((b) =>
    b.durationMode === 'percent' ? { ...b, durationPercent: values[pIdx++] } : b,
  )
  this.blocks.set(updated)
  this.blocksDirty.set(true)
  this.distributionError.set(null)
  ```

- **`openExercisePicker(order)`**: `pickingForBlockOrder.set(order); showExercisePicker.set(true)`.

- **`onExerciseSelected(result)`**: finds block by `order === pickingForBlockOrder()`, sets `exerciseId`/`exerciseName`, resets `variationId` to `null` and loads that Exercise's Variations (`VariationService.getAll`; also loaded for every pinned block when editing). Calls `blocks.update(arr => [...arr])`. Sets `blocksDirty.set(true)`.

- **`clearPinnedExercise(block)`**: `block.exerciseId = null; block.exerciseName = null; block.variationId = null`. Calls `blocks.update(arr => [...arr])`. Sets `blocksDirty.set(true)`.

- **`blocksValid()`**: returns true when:
  - Every `category` block has non-empty `categoryId` and `minExercises <= maxExercises`
  - Every `pinned` block has non-null `exerciseId`
  - Every `fixed` block has `durationSeconds >= 1`

- **`submit()`**: `isTouched.set(true)`. If `!canSave()` → return.
  - Compute effective total: `hasTotalDuration() ? totalDurationMinutes! : Math.ceil(derivedTotalSeconds() / 60)`.
  - Build payload with effective total and all blocks.
  - Create: `templateService.create(...)`. Edit: `templateService.update(templateId()!, ...)`.
  - On success: `router.navigate(['/templates'])`.
  - On error: `messageService.add({ severity: 'error', detail: t.instant('template.save_error') })`.

- **`formatDerived(seconds: number): string`**: formats as `H:MM:SS` if `seconds >= 3600`, else `M:SS`. Pads seconds to 2 digits.

## Layout

### Page structure

`div.page-content`: `display: flex; flex-direction: column; gap: 24px; padding: 24px; max-width: 760px; margin: 0 auto`.

### Sticky header

`div.sticky-header`: `position: sticky; top: var(--topnav-height, 56px); z-index: 99; background: var(--surface-card); border-bottom: 1px solid var(--surface-border); box-shadow: 0 2px 8px rgba(0,0,0,0.15)`.

`div.sticky-header__bar`: `display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 16px`. `h1` con `flex: 1; text-align: center`.

`div.validation-bar`: `padding: 0 24px 12px`.

### Derived total hint

`span.derived-total-hint`: shown directly below the `p-inputnumber` for total duration, within the same `div.field`. `display: block; font-size: 0.82rem; color: var(--text-color-secondary); margin-top: 4px`.

### Block row

`div.block-row`: `display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--surface-border); min-height: 48px; flex-wrap: wrap`.

Elements left to right: grip handle → selection mode toggle → `div.block-fields-inline` (flex 1, contains: category/pinned selector, duration mode toggle, duration input, min/max/inherit) → remove button.

`div.block-fields-inline`: `display: flex; align-items: center; gap: 6px; flex: 1; flex-wrap: wrap`.

`div.duration-mode-toggle`: `display: flex; gap: 2px; flex-shrink: 0`.

`div.duration-fixed-inputs`: `display: flex; align-items: center; gap: 2px; flex-shrink: 0`.

`span.duration-separator`: `font-size: 1rem; font-weight: 600; color: var(--text-color-secondary); padding: 0 1px`.

Category `p-select` in block row: `width: 180px` on desktop; `flex: 1; min-width: 120px` on mobile.

## Responsive

| Element                          | Mobile (< 768px)                   | Desktop (≥ 768px)     |
| -------------------------------- | ---------------------------------- | --------------------- |
| `.page-content`                  | `padding: 16px`                    | `padding: 24px`       |
| `sticky-header__bar h1`          | `font-size: var(--text-base)`      | `font-size: 1.1rem`   |
| `.block-row`                     | `flex-wrap: wrap`                  | single line           |
| category `p-select` in block row | `flex: 1; min-width: 120px`        | `width: 180px`        |
| min/max inputs                   | `display: none` (defaults apply)   | visible               |
| inherit checkbox                 | `display: none` (defaults to true) | visible               |
| `.rest-fields-row`               | `flex-direction: column`           | `flex-direction: row` |
| distribution row                 | `flex-wrap: wrap`                  | inline                |

> On mobile, `minExercises`, `maxExercises`, and `inheritSubcategories` are hidden — defaults (1, 5, true) always apply. Known V1 limitation.

## Loading state

Edit mode: `loading()` shows two `p-skeleton` in `.page-content`. Sticky header shows skeleton instead of save button. On load error: `p-message severity="error"` with `'template.load_error'`.

## Empty states

- **No blocks**: block list empty, only "Añadir bloque" button visible. Distribution row and percent-status hidden. Validation shows `validation.template.blocks_required`.
- **Pinned block with no exercise**: `span.pinned-placeholder` + "Seleccionar..." button. Validation shows `validation.template.block_exercise_required`.

## CSS classes (component-scoped)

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

.sticky-header__bar h1 {
  flex: 1;
  text-align: center;
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.validation-bar {
  padding: 0 24px 12px;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px;
  max-width: 760px;
  margin: 0 auto;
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

.field label {
  font-size: 13px;
  color: var(--text-color-secondary);
}

.field--inline {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  margin-bottom: 0;
}

.field--compact {
  margin-bottom: 0;
}

.derived-total-hint {
  display: block;
  font-size: 0.82rem;
  color: var(--text-color-secondary);
  margin-top: 4px;
}

.rest-fields-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.percent-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
  color: var(--text-color-secondary);
  margin-bottom: 8px;
  font-family: var(--font-mono, monospace);
}

.percent-status.error {
  color: var(--danger-color);
}

.percent-error-msg {
  font-size: 0.82rem;
}

.distribution-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 0;
  border-bottom: 1px solid var(--surface-border);
  margin-bottom: 4px;
}

.distribution-step-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.distribution-error {
  font-size: 0.82rem;
  color: var(--danger-color);
  width: 100%;
  margin-top: 2px;
}

/* CDK drag styles */
.cdk-drag-preview {
  border: 1px solid var(--primary-color);
  border-radius: 4px;
  background: var(--surface-card);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  opacity: 0.95;
  display: flex;
  align-items: center;
  padding: 8px 0;
}

.cdk-drag-placeholder {
  opacity: 0;
}

.cdk-drop-list-dragging .block-row:not(.cdk-drag-placeholder) {
  transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
}

.block-list {
  /* CDK container — no extra visual styles */
}

.block-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--surface-border);
  min-height: 48px;
  flex-wrap: wrap;
}

.block-row:last-of-type {
  border-bottom: none;
}

.block-drag-handle {
  cursor: grab;
  padding: 4px 6px;
  color: var(--text-color-secondary);
  display: flex;
  align-items: center;
  flex-shrink: 0;
  opacity: 0.45;
  transition: opacity 0.15s;
}

.block-drag-handle:hover {
  opacity: 1;
  color: var(--primary-color);
}

.block-drag-handle:active {
  cursor: grabbing;
}

.block-mode-toggle {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.block-fields-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  flex-wrap: wrap;
}

/* Category select inside a block row */
.block-fields-inline ::ng-deep .block-select {
  width: 180px;
  flex-shrink: 0;
}

.duration-mode-toggle {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.duration-fixed-inputs {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.duration-separator {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-color-secondary);
  padding: 0 1px;
  line-height: 1;
}

.pinned-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
  border-radius: 4px;
  font-size: 13px;
  color: var(--primary-color);
  max-width: 200px;
  overflow: hidden;
}

.pinned-chip__name {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pinned-placeholder {
  font-size: 13px;
  color: var(--text-color-secondary);
  font-style: italic;
  flex-shrink: 0;
}

.block-variation-select {
  min-width: 180px;
}

.add-block-row {
  margin-top: 12px;
}

@media (max-width: 767px) {
  .page-content {
    padding: 16px;
  }

  .sticky-header__bar h1 {
    font-size: var(--text-base);
  }

  .block-fields-inline ::ng-deep .block-select {
    flex: 1;
    min-width: 120px;
    width: auto;
  }

  /* Hide min/max/inherit on mobile — defaults always apply */
  .block-row p-inputnumber[name^='min_'],
  .block-row p-inputnumber[name^='max_'],
  .block-row p-checkbox[name^='inherit_'] {
    display: none;
  }

  .rest-fields-row {
    flex-direction: column;
  }
}
```

## i18n keys

| Key                                    | Spanish                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `template.new`                         | Nueva plantilla                                                                        |
| `template.edit`                        | Editar plantilla                                                                       |
| `template.section.basic`               | Información básica                                                                     |
| `template.section.rest`                | Descansos                                                                              |
| `template.name`                        | Nombre                                                                                 |
| `template.description`                 | Descripción                                                                            |
| `template.total_duration`              | Duración total (minutos)                                                               |
| `template.total_duration_placeholder`  | Opcional — déjalo vacío para derivar del total de bloques                              |
| `template.derived_total`               | Duración calculada                                                                     |
| `template.rest_between`                | Descanso entre ejercicios                                                              |
| `template.rest_duration`               | Duración (segundos)                                                                    |
| `template.long_rest_every`             | Descanso largo cada N ejercicios                                                       |
| `template.pre_start_countdown`         | Cuenta atrás antes de empezar (seg)                                                    |
| `template.pre_start_countdown_hint`    | 0 = desactivada. Se muestra tras pulsar Empezar, antes de que arranque cada ejercicio. |
| `template.blocks`                      | Bloques                                                                                |
| `template.total_percent`               | Total                                                                                  |
| `template.percent_must_be_100`         | debe sumar 100%                                                                        |
| `template.block.mode.category`         | Por categoría                                                                          |
| `template.block.mode.pinned`           | Ejercicio fijado                                                                       |
| `template.block.variation`             | Variación                                                                              |
| `template.block.base_exercise`         | Ejercicio base                                                                         |
| `template.block.variation_unavailable` | Variación no disponible                                                                |
| `template.block.duration_mode.percent` | Duración en porcentaje                                                                 |
| `template.block.duration_mode.fixed`   | Duración fija (MM:SS)                                                                  |
| `template.block.category_placeholder`  | Categoría...                                                                           |
| `template.block.duration_percent`      | Duración (%)                                                                           |
| `template.block.duration_minutes`      | Minutos                                                                                |
| `template.block.duration_seconds`      | Segundos                                                                               |
| `template.block.min`                   | Mín. ejercicios                                                                        |
| `template.block.max`                   | Máx. ejercicios                                                                        |
| `template.block.inherit_subcategories` | Incluir subcategorías                                                                  |
| `template.block.no_exercise_selected`  | Sin ejercicio                                                                          |
| `template.block.select_exercise`       | Seleccionar...                                                                         |
| `template.block.remove`                | Quitar bloque                                                                          |
| `template.add_block`                   | Añadir bloque                                                                          |
| `template.distribute.uniform`          | Distribución uniforme                                                                  |
| `template.distribute.incremental`      | Incremental ↑                                                                          |
| `template.distribute.decremental`      | Decremental ↓                                                                          |
| `template.distribute.step_invalid`     | El incremento es demasiado grande para el número de bloques                            |
| `template.save_error`                  | Error al guardar la plantilla                                                          |
| `template.load_error`                  | Error al cargar la plantilla                                                           |
| `action.save`                          | Guardar                                                                                |
| `action.back`                          | Volver                                                                                 |
| `action.clear`                         | Limpiar                                                                                |
| `action.change`                        | Cambiar...                                                                             |

## Validation

Items para `<app-validation-summary>`. Visibles cuando `isTouched() && !canSave()`:

- `{ key: 'validation.template.name_required', fieldId: 'field-tpl-name' }` — cuando `name.trim() === ''`
- `{ key: 'validation.template.blocks_required' }` — cuando `blocks().length === 0`
- `{ key: 'validation.template.blocks_sum_100' }` — cuando `hasTotalDuration() && blocks().length > 0 && !percentageOk()`
- `{ key: 'validation.template.blocks_fixed_only' }` — cuando `!hasTotalDuration() && blocks().length > 0 && !allBlocksFixed()`
- `{ key: 'validation.template.blocks_minmax' }` — cuando algún `category` block tiene `minExercises > maxExercises`
- `{ key: 'validation.template.block_exercise_required' }` — cuando algún `pinned` block tiene `exerciseId === null`
- `{ key: 'validation.template.block_category_required' }` — cuando algún `category` block tiene `categoryId` vacío
- `{ key: 'validation.template.block_duration_required' }` — cuando algún `fixed` block tiene `durationSeconds < 1`
