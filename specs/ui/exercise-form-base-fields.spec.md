# ExerciseFormBaseFieldsComponent

## Metadata

- **Type**: component (shared, no route)
- **Selector**: `app-exercise-form-base-fields`
- **File**: `frontend/src/app/infrastructure/exercises/forms/exercise-form-base-fields.component.ts`
- **Utils**: `frontend/src/app/infrastructure/exercises/forms/exercise-form-base.utils.ts`

## Purpose

Shared component that renders the common fields present in every exercise form. Wraps all fields in a single collapsible panel so the user can fill in the common data and then collapse it to focus on the type-specific section below. Used by all exercise type form components.

## Inputs / Outputs

| Name               | Type                 | Required | Description                                       |
| ------------------ | -------------------- | -------- | ------------------------------------------------- |
| `[form]`           | `FormGroup`          | yes      | Parent form; must include the base controls       |
| `[exerciseId]`     | `string \| null`     | no       | Exercise ID — null in create mode (staging)       |
| `[exerciseToFill]` | `Exercise \| null`   | no       | When set, fills the base form controls reactively |
| `(touched)`        | `EventEmitter<void>` | no       | Emitted when the user blurs the name field        |

## Base form controls (utils)

The parent form must include the controls returned by `createBaseExerciseFormControls()` from `exercise-form-base.utils.ts`:

```typescript
form = new FormGroup({
  ...createBaseExerciseFormControls(),
  // plus any type-specific controls
})
```

`createBaseExerciseFormControls()` returns:

| Control               | Type                            | Validators              | Notes                                           |
| --------------------- | ------------------------------- | ----------------------- | ----------------------------------------------- |
| `name`                | `FormControl<string>`           | `Validators.required`   |                                                 |
| `difficulty`          | `FormControl<number\|null>`     | `Validators.required`   | Rendered as `p-rating`                          |
| `categoryIds`         | `FormControl<TreeNode[]>`       | `atLeastOneValidator()` |                                                 |
| `bpm`                 | `FormControl<number\|null>`     | —                       |                                                 |
| `successCriteria`     | `FormControl<SuccessCriterion>` | —                       | Default: `{version:1,type:'free',content:null}` |
| `url`                 | `FormControl<string\|null>`     | —                       | In Opciones avanzadas                           |
| `notes`               | `FormControl<string\|null>`     | —                       | In Opciones avanzadas                           |
| `manualPriority`      | `FormControl<string\|null>`     | —                       | In Opciones avanzadas                           |
| `favorite`            | `FormControl<boolean>`          | —                       | In Opciones avanzadas                           |
| `temporaryBlockUntil` | `FormControl<Date\|null>`       | —                       | In Opciones avanzadas                           |
| `physicalIntensity`   | `FormControl<number>`           | —                       | 0–5, default 3                                  |
| `isWarmup`            | `FormControl<boolean>`          | —                       | default false                                   |

`extractBaseExercisePayload(form)` maps these controls to the REST payload shape. Maps `successCriteria` to the `successCriteria` field (not `description`).

## Public API

| Method             | Returns  | Description                                        |
| ------------------ | -------- | -------------------------------------------------- |
| `getStagedFiles()` | `File[]` | Returns files staged for upload (create mode only) |

In create mode, the parent calls `getStagedFiles()` after `exerciseService.create()` and uploads each file via `attachmentService.upload(newId, file)`.

## State (internal)

- `categoryTreeNodes = signal<TreeNode[]>([])` — populated from `CategoryService.getAll()` in `ngOnInit`
- `_exerciseToFill = signal<Exercise | null>(null)` — fed by the `exerciseToFill` setter input
- `effect()` in constructor: when both `_exerciseToFill` and `categoryTreeNodes` are set, calls `doFill(ex, nodes)`
- `panelHeader = computed(() => ctrl('name').value?.trim() || ('exercise.field.name_placeholder' | translate))` — drives the collapsible header

## Template

### Outer collapsible panel

```
p-panel [toggleable]="true" [collapsed]="false"
  ng-template#header
    span.panel-header-name {{ panelHeader() }}
```

The panel is expanded by default. When collapsed it shows only the exercise name (or the placeholder text if empty). The toggle icon is the default `p-panel` chevron.

### Main fields (inside panel)

```
div.base-fields

  // Row 1: Nombre — static label above (same convention as the other fields)
  div.field
    label for="field-name": i18n: 'exercise.field.name'
    input pInputText id="field-name"
      [formControl]: ctrl('name')
      (blur): touched.emit()

  // Row 2: Dificultad + BPM + Categorías (three-column)
  div.fields-compact-row
    div.field
      label for="field-difficulty": i18n: 'exercise.field.difficulty'
      p-rating id="field-difficulty"
        [formControl]: ctrl('difficulty')
        [stars]: 5
        [cancel]: false

    div.field
      label for="field-bpm": i18n: 'exercise.field.bpm'
      p-inputnumber id="field-bpm"
        [formControl]: ctrl('bpm')
        [showButtons]: true
        buttonLayout: "stacked"
        [step]: 5
        [min]: 20
        [max]: 300
        suffix: " bpm"

    div.field.field--grow
      label for="field-categories": i18n: 'exercise.field.categories'
      p-treeSelect id="field-categories"
        [options]: categoryTreeNodes()
        [formControl]: ctrl('categoryIds')
        selectionMode: "multiple"
        display: "chip"
        [placeholder]: 'exercise.field.categories_placeholder' | translate
        styleClass: "w-full"

  // Row 3: Intensidad física + Calentamiento
  div.fields-compact-row
    div.field
      label for="field-physical-intensity": i18n: 'exercise.field.physical_intensity'
      p-selectbutton id="field-physical-intensity"
        [options]: [0,1,2,3,4,5]
        [formControl]: ctrl('physicalIntensity')
        // sin optionLabel — muestra el número directamente

    div.field
      label for="field-is-warmup": i18n: 'exercise.field.is_warmup'
      p-toggleswitch id="field-is-warmup"
        [formControl]: ctrl('isWarmup')

  // Row 4: Criterio de éxito
  app-success-criterion-field
    [formControl]: ctrl('successCriteria')

  // Row 4: Opciones avanzadas (collapsible)
  p-accordion [value]="null"
    p-accordion-panel value="advanced"
      p-accordion-header: i18n: 'exercise.section.advanced'
      p-accordion-content

        // Sub-row: Prioridad + Favorito + Bloqueado
        div.fields-compact-row
          div.field
            label for="field-priority": i18n: 'exercise.field.manual_priority'
            p-select id="field-priority"
              [options]: priorityOptions
              [formControl]: ctrl('manualPriority')
              optionLabel: "label"
              optionValue: "value"
              ng-template#selectedItem let-opt
                span [style.color]: opt.color  {{ opt.icon }}  {{ opt.label | translate }}
              ng-template#item let-opt
                span [style.color]: opt.color  {{ opt.icon }}  {{ opt.label | translate }}

          div.field
            label for="field-favorite": i18n: 'exercise.field.favorite'
            p-toggleswitch id="field-favorite"
              [formControl]: ctrl('favorite')

          p-floatlabel
            p-datepicker id="field-temporary-block"
              [formControl]: ctrl('temporaryBlockUntil')
              [minDate]: today
              dateFormat: "dd/mm/yy"
              appendTo: "body"
            label for="field-temporary-block": i18n: 'exercise.field.temporary_block_until'

        // URL
        p-floatlabel
          input pInputText id="field-url" type="url"
            [formControl]: ctrl('url')
            style: "width: 100%"
          label for="field-url": i18n: 'exercise.field.url'

        // Notas
        div.field
          label for="field-notes": i18n: 'exercise.field.notes'
          p-editor id="field-notes"
            [formControl]: ctrl('notes')
            [style]: { height: '120px' }
            ng-template#header → toolbar completo (ver DESIGN.md § Rich text fields)

  // Row 5: Adjuntos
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

## Form fill on edit

When `exerciseToFill` is set (edit mode), `doFill()` populates:

| Control               | Source                                                           |
| --------------------- | ---------------------------------------------------------------- |
| `name`                | `ex.name`                                                        |
| `difficulty`          | `ex.difficulty`                                                  |
| `categoryIds`         | `findNodesByIds(nodes, ex.categories[].id)`                      |
| `bpm`                 | `ex.bpm`                                                         |
| `successCriteria`     | `ex.successCriteria ?? { version:1, type:'free', content:null }` |
| `url`                 | `ex.url`                                                         |
| `notes`               | `ex.notes`                                                       |
| `manualPriority`      | `ex.manualPriority`                                              |
| `favorite`            | `ex.favorite`                                                    |
| `temporaryBlockUntil` | `new Date(ex.temporaryBlockUntil)` or null                       |
| `physicalIntensity`   | `ex.physicalIntensity ?? 3`                                      |
| `isWarmup`            | `ex.isWarmup ?? false`                                           |

## Layout

### Three-column compact row

```css
.fields-compact-row {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 16px;
  align-items: end;
}
```

`auto` for Dificultad (stars width) and BPM (narrow input). `1fr` for Categorías (fills remaining space).

On mobile (`< 768px`): single column, all fields at 100%.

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
  grid-template-columns: auto auto 1fr;
  gap: 16px;
  align-items: end;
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
  .fields-compact-row {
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
}
```

## i18n keys

| Key                                     | Spanish                    |
| --------------------------------------- | -------------------------- |
| `exercise.field.name`                   | Nombre                     |
| `exercise.field.name_placeholder`       | Nuevo ejercicio            |
| `exercise.field.difficulty`             | Dificultad                 |
| `exercise.field.bpm`                    | BPM                        |
| `exercise.field.categories`             | Categorías                 |
| `exercise.field.categories_placeholder` | Seleccionar categorías...  |
| `exercise.field.manual_priority`        | Prioridad                  |
| `exercise.field.favorite`               | Favorito                   |
| `exercise.field.temporary_block_until`  | Bloqueado hasta            |
| `exercise.field.url`                    | URL de referencia          |
| `exercise.field.notes`                  | Notas                      |
| `exercise.section.advanced`             | Opciones avanzadas         |
| `exercise.section.attachments`          | Archivos adjuntos          |
| `exercise.priority.low`                 | Baja                       |
| `exercise.priority.normal`              | Normal                     |
| `exercise.priority.high`                | Alta                       |
| `exercise.field.physical_intensity`     | Intensidad física (0–5)    |
| `exercise.field.is_warmup`              | Ejercicio de calentamiento |
