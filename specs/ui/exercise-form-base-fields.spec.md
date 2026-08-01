# ExerciseFormBaseFieldsComponent

## Metadata

- **Type**: component (shared, no route)
- **Selector**: `app-exercise-form-base-fields`
- **File**: `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts`
- **Utils**: `frontend/src/app/infrastructure/exercises/forms/exercise-form-base.utils.ts`

## Purpose

Shared component that renders the common fields present in every exercise form. Wraps all fields in a single collapsible panel so the user can fill in the common data and then collapse it to focus on the type-specific section below. Used by all exercise type form components.

## Inputs / Outputs

| Name               | Type                 | Required | Description                                                               |
| ------------------ | -------------------- | -------- | ------------------------------------------------------------------------- |
| `[form]`           | `FormGroup`          | yes      | Parent form; must include the base controls                               |
| `[exerciseId]`     | `string \| null`     | no       | Exercise ID — null in create mode (staging)                               |
| `[exerciseToFill]` | `Exercise \| null`   | no       | When set, fills the base form controls reactively                         |
| `(touched)`        | `EventEmitter<void>` | no       | Emitted when the user blurs the name field or the success criterion field |

## Base form controls (utils)

The parent form must include the controls returned by `createBaseExerciseFormControls()` from `exercise-form-base.utils.ts`:

```typescript
form = new FormGroup({
  ...createBaseExerciseFormControls(),
  // plus any type-specific controls
})
```

`createBaseExerciseFormControls()` returns:

| Control                       | Type                            | Validators              | Notes                                                                                                                   |
| ----------------------------- | ------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `name`                        | `FormControl<string>`           | `Validators.required`   |                                                                                                                         |
| `difficulty`                  | `FormControl<number\|null>`     | `Validators.required`   | Rendered as `p-rating`                                                                                                  |
| `categoryIds`                 | `FormControl<TreeNode[]>`       | `atLeastOneValidator()` |                                                                                                                         |
| `bpm`                         | `FormControl<number\|null>`     | —                       | Rendered via `app-bpm-input`                                                                                            |
| `metronomePresetId`           | `FormControl<string\|null>`     | —                       | Next to BPM (ADR-0064) — mirrors BPM's own resolution pattern, not tucked in Opciones avanzadas                         |
| `successCriteria`             | `FormControl<SuccessCriterion>` | —                       | Default: `{version:1,type:'free',content:null}`                                                                         |
| `instructions`                | `FormControl<string\|null>`     | —                       | Rich text (`app-rich-text-editor`)                                                                                      |
| `instructionsGateRecommended` | `FormControl<boolean>`          | —                       | Directly below Instrucciones (not Opciones avanzadas) — see "Instructions Gate field" below, ADR-0068. Default `false`. |
| `url`                         | `FormControl<string\|null>`     | —                       | In Opciones avanzadas                                                                                                   |
| `manualPriority`              | `FormControl<string\|null>`     | —                       | In Opciones avanzadas                                                                                                   |
| `favorite`                    | `FormControl<boolean>`          | —                       | In Opciones avanzadas                                                                                                   |
| `isWarmup`                    | `FormControl<boolean>`          | —                       | In Opciones avanzadas, default false                                                                                    |
| `physicalIntensity`           | `FormControl<number>`           | —                       | In Opciones avanzadas, 0–5, default 3                                                                                   |
| `temporaryBlockUntil`         | `FormControl<Date\|null>`       | —                       | In Opciones avanzadas                                                                                                   |

There is no separate `notes` control on this component — free-text goes in `instructions`.

`extractBaseExercisePayload(form)` maps these controls to the REST payload shape, including `metronomePresetId` and, as of ADR-0068, `instructionsGateRecommended` (`(form.get('instructionsGateRecommended')?.value as boolean) ?? false`).

## Public API

| Method                  | Returns                                                             | Description                                                   |
| ----------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- |
| `getStagedFiles()`      | `File[]`                                                            | Returns files staged for upload (create mode only)            |
| `getBufferedBookRefs()` | `Array<{bookId: string; pages: string\|null; notes: string\|null}>` | Returns BookReferences staged for creation (create mode only) |

In create mode, the parent calls both after `exerciseService.create()`: uploads each staged file via `attachmentService.upload(newId, file)`, and creates each buffered BookReference via `bookRefService.create(newId, ref)`.

## State (internal)

- `categoryTreeNodes = signal<TreeNode[]>([])` — populated from `CategoryService.getAll()` in `ngOnInit`
- `metronomePresets = signal<MetronomePreset[]>([])` — populated from `MetronomePresetService.getAll()` in `ngOnInit`
- `_exerciseToFill = signal<Exercise | null>(null)` — fed by the `exerciseToFill` setter input
- `effect()` in constructor: when both `_exerciseToFill` and `categoryTreeNodes` are set, calls `doFill(ex, nodes)`
- `panelHeaderName` — plain getter (not a signal/computed) reading `form.get('name').value.trim()`, evaluated on every change-detection pass — drives the collapsible header
- `readonly instructionsValue = signal<string | null>(null)`, populated in `ngOnInit()` — **not** `toSignal(this.form.controls.instructions.valueChanges, ...)` as a field initializer: `form` is an `@Input`, not yet bound at construction time (field initializers and the constructor body both run before Angular assigns `@Input`-bound properties), so `this.form` would be `undefined` there. `ngOnInit()` sets the initial value and subscribes to `valueChanges`:
  ```ts
  this.instructionsValue.set(this.ctrl('instructions').value as string | null)
  this.ctrl('instructions').valueChanges.subscribe((v) => this.instructionsValue.set(v))
  ```
- `readonly hasInstructions = computed(() => { const v = this.instructionsValue(); if (!v) return false; return v.replace(/<[^>]*>/g, '').trim().length > 0 })` — a stripped-text check, **not** the `!html || html === '<p><br></p>'` idiom used elsewhere (`exercise-form.component.ts`, `variation-form.component.ts`, `success-criterion-field.component.ts`, `template-form-page.component.ts`, `checklist-template-form-page.component.ts`) for "is this rich-text field empty". Verified against a real browser: clearing an already-populated `p-editor` can settle on `<p></p>` (no `<br>`) depending on how it was cleared, not just the `<p><br></p>` that idiom checks for — an exact-match check misses that case, silently leaving `instructionsGateRecommended` stuck `true` with nothing to gate on. The stripped-text check handles both (and any other empty variant) uniformly.
- **New `effect()` in constructor** (Instructions Gate auto-reset, ADR-0068): forces `instructionsGateRecommended` back to `false` the instant `instructions` becomes empty while it was `true` — so the invalid combination (`instructionsGateRecommended: true` with empty `instructions`) is never reachable from the UI, not even transiently by clearing the rich text editor after having enabled the toggle:
  ```ts
  effect(() => {
    if (!this.hasInstructions() && this.ctrl('instructionsGateRecommended').value) {
      this.ctrl('instructionsGateRecommended').setValue(false)
    }
  })
  ```

## Template

### Outer collapsible panel

```
p-panel [toggleable]="true" [collapsed]="false"
  ng-template#header
    span.panel-header-name {{ panelHeaderName || ('exercise.field.name_placeholder' | translate) }}
```

The panel is expanded by default. When collapsed it shows only the exercise name (or the placeholder text if empty). The toggle icon is the default `p-panel` chevron.

### Main fields (inside panel)

```
div.base-fields

  // Nombre — static label above (same convention as the other fields)
  div.field
    label for="field-name": i18n: 'exercise.field.name'
    input pInputText id="field-name"
      [formControl]: ctrl('name')
      (blur): touched.emit()

  // Dificultad + BPM + Preset de metrónomo + Categorías (four-column)
  div.fields-compact-row
    div.field
      label for="field-difficulty": i18n: 'exercise.field.difficulty'
      p-rating id="field-difficulty"
        [formControl]: ctrl('difficulty')
        [stars]: 5

    div.field
      label for="field-bpm": i18n: 'exercise.field.bpm'
      app-bpm-input inputId="field-bpm"
        [formControl]: ctrl('bpm')

    div.field
      label for="field-metronome-preset": i18n: 'exercise.field.metronome_preset'
      p-select id="field-metronome-preset"
        [options]: metronomePresets()
        [formControl]: ctrl('metronomePresetId')
        optionLabel: "name"
        optionValue: "id"
        [showClear]: true
        [placeholder]: 'exercise.field.metronome_preset_placeholder' | translate
        styleClass: "w-full"

    div.field.field--grow
      label for="field-categories": i18n: 'exercise.field.categories'
      p-treeSelect id="field-categories"
        [options]: categoryTreeNodes()
        [formControl]: ctrl('categoryIds')
        selectionMode: "multiple"
        display: "chip"
        [placeholder]: 'exercise.field.categories_placeholder' | translate
        styleClass: "w-full"

  // Criterio de éxito — see success-criterion-field.spec.md
  app-success-criterion-field
    [formControl]: ctrl('successCriteria')
    (touched): touched.emit()

  // Instrucciones
  div.field
    label for="field-instructions": i18n: 'exercise.field.instructions'
    app-rich-text-editor id="field-instructions"
      [formControl]: ctrl('instructions')
      height: "180px"

  // Instructions Gate (ADR-0068) — directly below Instrucciones, not
  // Opciones avanzadas: it's coupled to that field's content, not a
  // general-purpose flag like Favorito/Calentamiento. The <label> has NO
  // `for` attribute — same as Favorito/Calentamiento above, deliberately
  // (ADR-0062): a `for` pointing at the p-toggleswitch's id triggers native
  // label→control click forwarding, which double-fires against this row's
  // own (click) handler and cancels out (confirmed via E2E: the row's own
  // toggle handler never observed a state change when `for` was present).
  div.field (click)="onInstructionsGateToggleRowClick($event)"
    label: i18n: 'exercise.field.instructions_gate_recommended'
    span [pTooltip]="hasInstructions() ? null : ('exercise.field.instructions_gate_disabled_hint' | translate)"
      p-toggleswitch id="field-instructions-gate"
        [formControl]: ctrl('instructionsGateRecommended')
        [disabled]: !hasInstructions()

  // Opciones avanzadas (collapsible)
  p-accordion [value]="null"
    p-accordion-panel value="advanced"
      p-accordion-header: i18n: 'exercise.section.advanced'
      p-accordion-content

        // Sub-row: Prioridad + Favorito + Calentamiento + Intensidad física + Bloqueado hasta
        div.fields-advanced-row
          div.field
            label for="field-priority": i18n: 'exercise.field.manual_priority'
            p-select id="field-priority"
              [options]: priorityOptions
              [formControl]: ctrl('manualPriority')
              optionLabel: "label"
              optionValue: "value"
              [showClear]: true
              styleClass: "w-full"
              ng-template#selectedItem let-opt
                span [style.color]: opt.color  {{ opt.icon }}  {{ opt.label | translate }}
              ng-template#item let-opt
                span [style.color]: opt.color  {{ opt.icon }}  {{ opt.label | translate }}

          // Guarded-click wrapper, not a <label> (ADR-0062) — a native <label>
          // around p-toggleswitch double-fires and silently no-ops on click.
          div.field (click)="onFavoriteToggleRowClick($event)"
            label: i18n: 'exercise.field.favorite'
            p-toggleswitch
              [formControl]: ctrl('favorite')

          div.field (click)="onWarmupToggleRowClick($event)"
            label: i18n: 'exercise.field.is_warmup'
            p-toggleswitch
              [formControl]: ctrl('isWarmup')

          div.field
            label for="field-intensity": i18n: 'exercise.field.physical_intensity'
            p-inputnumber id="field-intensity"
              [formControl]: ctrl('physicalIntensity')
              [showButtons]: true
              buttonLayout: "stacked"
              [step]: 1
              [min]: 0
              [max]: 5
              [suffix]: " / 5"
              [inputStyle]: { width: '52px' }
            span (muted, text-xs): {{ physicalIntensityLabel() }}

          div.field
            label for="field-temporary-block": i18n: 'exercise.field.temporary_block_until'
            p-datepicker id="field-temporary-block"
              [formControl]: ctrl('temporaryBlockUntil')
              [minDate]: today
              dateFormat: "dd/mm/yy"
              appendTo: "body"
              [inputStyle]: { width: '110px' }

        // URL
        p-floatlabel
          input pInputText id="field-url" type="url"
            [formControl]: ctrl('url')
            style: "width: 100%"
          label for="field-url": i18n: 'exercise.field.url'

  // Libros — BookReferences, collapsed by default
  app-exercise-books-section #bookRefsPanel
    [exerciseId]: exerciseId

  // Adjuntos
  div.field
    label: i18n: 'exercise.section.attachments'
    app-exercise-attachment-panel #attachmentPanel
      [exerciseId]: exerciseId
```

## Priority options

```typescript
readonly priorityOptions = [
  { value: 'low',    label: 'exercise.priority.low',    icon: '▼', color: 'var(--text-color-secondary)' },
  { value: 'normal', label: 'exercise.priority.normal', icon: '▬', color: 'var(--text-color)'           },
  { value: 'high',   label: 'exercise.priority.high',   icon: '▲', color: 'var(--warning-color)'        },
]
```

## Row-click affordance for toggles (ADR-0062)

`favorite`, `isWarmup`, and `instructionsGateRecommended` are each wrapped in a `div.field` with a `(click)` handler (`onFavoriteToggleRowClick` / `onWarmupToggleRowClick` / `onInstructionsGateToggleRowClick`) instead of a native `<label>`. Each handler early-returns via `isToggleSwitchTarget(event)` when the click already landed on the `p-toggleswitch` itself, so its own host click listener isn't double-fired. This lets the user click the label text _or_ the switch interchangeably, without the native-`<label>`-forwarding bug documented in ADR-0062 (a physical click on a `p-toggleswitch` wrapped in `<label>` fires twice and cancels itself out — confirmed via `aria-checked` never changing on click, only via keyboard Space).

```ts
onInstructionsGateToggleRowClick(event: MouseEvent): void {
  if (isToggleSwitchTarget(event)) return
  if (!this.hasInstructions()) return // disabled — row-click must not bypass that
  const c = this.ctrl('instructionsGateRecommended')
  c.setValue(!c.value)
}
```

The extra `hasInstructions()` guard (absent from the other two toggles) matters here specifically because `[disabled]` on the inner `p-toggleswitch` only blocks clicks landing directly on the switch — the row-click handler is a separate listener on the outer `div.field` and would otherwise still fire and flip the value even while the switch renders disabled.

## Form fill on edit

When `exerciseToFill` is set (edit mode), `doFill()` populates:

| Control                       | Source                                                           |
| ----------------------------- | ---------------------------------------------------------------- |
| `name`                        | `ex.name`                                                        |
| `difficulty`                  | `ex.difficulty`                                                  |
| `categoryIds`                 | `findNodesByIds(nodes, ex.categories[].id)`                      |
| `bpm`                         | `ex.bpm`                                                         |
| `metronomePresetId`           | `ex.metronomePresetId ?? null`                                   |
| `successCriteria`             | `ex.successCriteria ?? { version:1, type:'free', content:null }` |
| `instructions`                | `ex.instructions`                                                |
| `instructionsGateRecommended` | `ex.instructionsGateRecommended ?? false`                        |
| `url`                         | `ex.url`                                                         |
| `manualPriority`              | `ex.manualPriority`                                              |
| `favorite`                    | `ex.favorite`                                                    |
| `temporaryBlockUntil`         | `new Date(ex.temporaryBlockUntil)` or null                       |
| `physicalIntensity`           | `ex.physicalIntensity ?? 3`                                      |
| `isWarmup`                    | `ex.isWarmup ?? false`                                           |

## Layout

### Four-column compact row

```css
.fields-compact-row {
  display: grid;
  grid-template-columns: auto auto auto 1fr;
  gap: 16px;
  align-items: end;
}
```

`auto` for Dificultad (stars width), BPM, and Preset de metrónomo (narrow select). `1fr` for Categorías (fills remaining space, last column). Metronome preset was moved here from Opciones avanzadas — it belongs next to the other tempo-related field, BPM, not filed under advanced/rarely-used options.

### Advanced options row

```css
.fields-advanced-row {
  display: grid;
  grid-template-columns: 180px auto auto auto auto;
  gap: 16px;
  align-items: start;
}
```

`180px` fixed for Prioridad (the widest field), `auto` for the remaining four (Favorito, Calentamiento, Intensidad física, Bloqueado hasta).

On mobile (`< 768px`): both rows collapse to a single column, all fields at 100%.

### Base fields container

```css
.base-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
```

## CSS classes (component-scoped)

```css
.base-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 0;
}

.fields-compact-row {
  display: grid;
  grid-template-columns: auto auto auto 1fr;
  gap: 16px;
  align-items: end;
}

.fields-advanced-row {
  display: grid;
  grid-template-columns: 180px auto auto auto auto;
  gap: 16px;
  align-items: start;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field--grow {
  min-width: 0; /* prevents grid blowout from chip content */
}

@media (max-width: 767px) {
  .fields-compact-row,
  .fields-advanced-row {
    grid-template-columns: 1fr;
  }
}
```

## Usage example

```html
<app-exercise-form-base-fields
  #baseFields
  [form]="form"
  [exerciseId]="exercise()?.id ?? null"
  [exerciseToFill]="exercise()"
  (touched)="isTouched.set(true)"
/>
```

```typescript
@ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

async onSave(): Promise<void> {
  const payload = {
    type: 'free' as const,
    payload: { version: 1 },
    ...extractBaseExercisePayload(this.form),
  }
  const created = await this.exerciseService.create(payload)
  for (const file of this.baseFields?.getStagedFiles() ?? []) {
    await this.attachmentService.upload(created.id, file)
  }
  for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
    await this.bookRefService.create(created.id, ref)
  }
}
```

## i18n keys

| Key                                              | Spanish                                                    |
| ------------------------------------------------ | ---------------------------------------------------------- |
| `exercise.field.name`                            | Nombre                                                     |
| `exercise.field.name_placeholder`                | Nuevo ejercicio                                            |
| `exercise.field.difficulty`                      | Dificultad                                                 |
| `exercise.field.bpm`                             | BPM                                                        |
| `exercise.field.metronome_preset`                | Preset de metrónomo                                        |
| `exercise.field.metronome_preset_placeholder`    | Ninguno                                                    |
| `exercise.field.categories`                      | Categorías                                                 |
| `exercise.field.categories_placeholder`          | Seleccionar categorías...                                  |
| `exercise.field.instructions`                    | Instrucciones                                              |
| `exercise.field.instructions_gate_recommended`   | Recomendar leer instrucciones antes de empezar             |
| `exercise.field.instructions_gate_disabled_hint` | Añade instrucciones primero para poder activar esta opción |
| `exercise.field.manual_priority`                 | Prioridad                                                  |
| `exercise.field.favorite`                        | Favorito                                                   |
| `exercise.field.is_warmup`                       | Calentamiento                                              |
| `exercise.field.physical_intensity`              | Intensidad física                                          |
| `exercise.field.temporary_block_until`           | Bloqueado hasta                                            |
| `exercise.field.url`                             | URL de referencia                                          |
| `exercise.section.advanced`                      | Opciones avanzadas                                         |
| `exercise.section.attachments`                   | Archivos adjuntos                                          |
| `exercise.priority.low`                          | Baja                                                       |
| `exercise.priority.normal`                       | Normal                                                     |
| `exercise.priority.high`                         | Alta                                                       |
| `exercise.physical_intensity.0`                  | Sin carga                                                  |
| `exercise.physical_intensity.1`                  | Muy ligera                                                 |
| `exercise.physical_intensity.2`                  | Ligera                                                     |
| `exercise.physical_intensity.3`                  | Moderada                                                   |
| `exercise.physical_intensity.4`                  | Intensa                                                    |
| `exercise.physical_intensity.5`                  | Máxima                                                     |

## Validation

No `ValidationItem`/`pendingValidations` entry — unlike `name`/`difficulty`/`categoryIds`, this field has no invalid state reachable through the UI to summarize. Enforcement is structural instead: the `[disabled]` binding on the toggle (driven by `hasInstructions()`) prevents turning it on without instructions in the first place, and the constructor `effect()` (see `## State (internal)`) forces it back to `false` if `instructions` is cleared afterward. `form.invalid` is never affected by this field — `Validators` on `instructionsGateRecommended` are unnecessary (the disabled/auto-reset pair already guarantees `instructionsGateRecommended === true` implies non-empty `instructions` at every point in the form's lifecycle, not just at submit time).

## Additional imports required

`primeng/tooltip`'s `Tooltip` (for `pTooltip` on the toggle's wrapper) — not imported in the component today.
