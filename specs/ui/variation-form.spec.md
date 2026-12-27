# VariationFormComponent

## Metadata

- **Type**: component (shared, no route — embedded inline by `ExerciseDetailComponent`, see `specs/ui/exercise-detail.spec.md`)
- **Selector**: `app-variation-form`
- **File**: `frontend/src/app/infrastructure/exercises/variation-form.component.ts`

## Purpose

Create/edit form for a Variation. Every field is optional except `name` — an unset field means "inherit from the Exercise," which is why numeric/select fields use an explicit "hereda del ejercicio" placeholder rather than a default value. Emits the built `CreateVariationInput` payload on save; does not call any service itself (the parent — `ExerciseDetailComponent` — owns the actual `VariationService.create`/`update` call and reload).

## Inputs / Outputs

| Name                | Type                                 | Required | Description                                                          |
| ------------------- | ------------------------------------ | -------- | -------------------------------------------------------------------- |
| `[variationToEdit]` | `Variation \| null`                  | no       | `null` → create mode. Set → edit mode, prefills every field.         |
| `[exerciseType]`    | `string \| null`                     | no       | Type of the parent Exercise. `strumming` shows the pattern selector. |
| `(saved)`           | `EventEmitter<CreateVariationInput>` | no       | Emitted on submit once `name` is non-blank                           |
| `(cancelled)`       | `EventEmitter<void>`                 | no       | Emitted when "Cancelar" is clicked                                   |

Note: this component uses template-driven forms (`FormsModule`/`ngModel`), not Reactive Forms — unlike `ExerciseFormBaseFieldsComponent` and every exercise-type form, which are all Reactive Forms. Pre-existing inconsistency, not something to fix as part of documenting this.

## State

- `metronomePresets = signal<MetronomePreset[]>([])` — populated from `MetronomePresetService.getAll()` in `ngOnInit()`
- `strummingPatterns = signal<StrummingPattern[]>([])` — loaded in `ngOnInit()` only when `exerciseType === 'strumming'`; `strummingPatternId: string | null = null`
- `@ViewChild(NgForm) ngForm?: NgForm` — the template-driven form directive, used only to read `.dirty` for validation gating
- Plain component fields (not signals — template-driven form bindings): `name = ''`, `description = ''`, `difficulty: number | null = null`, `bpm: number | null = null`, `key = ''`, `pattern = ''`, `fingering = ''`, `notes = ''`, `metronomePresetId: string | null = null`
- `get pendingValidations(): ValidationItem[]` — getter, not a signal. Returns `[]` unless `ngForm.dirty || !!variationToEdit` (i.e. shows nothing in create mode until the user has actually touched something, but shows immediately in edit mode). Only rule: `name.trim()` empty → `{ key: 'validation.variation.name_required', fieldId: 'field-var-name' }`
- `get firstValidationMsg(): string | undefined` — `t.instant(pendingValidations[0].key)`, or `undefined` if none. Feeds the `p-tooltip` on the disabled Guardar button.

## Template

```
form.vform (ngSubmit)="submit()"
  h4.vform-title {{ (variationToEdit ? 'variation.edit' : 'variation.add') | translate }}

  div.field
    label {{ 'variation.name' | translate }}
    input pInputText id="field-var-name" name="name" required
      [(ngModel)]: name

  div.field
    label {{ 'variation.description' | translate }}
    app-rich-text-editor name="description" height="110px"
      [(ngModel)]: description

  // Dificultad + BPM + Preset de metrónomo (three-column)
  div.row3
    div.field
      label {{ 'variation.difficulty' | translate }} (1–5)
      p-inputnumber name="difficulty"
        [(ngModel)]: difficulty
        [min]: 1
        [max]: 5
        [placeholder]: 'variation.inherit' | translate

    div.field
      label {{ 'variation.bpm' | translate }}
      p-inputnumber name="bpm"
        [(ngModel)]: bpm
        [showButtons]: true
        buttonLayout: "horizontal"
        [step]: 5
        [min]: 20
        incrementButtonIcon: "pi pi-plus"
        decrementButtonIcon: "pi pi-minus"
        [placeholder]: 'variation.inherit' | translate

    div.field
      label for="field-var-metronome-preset": i18n: 'exercise.field.metronome_preset'
      p-select id="field-var-metronome-preset" name="metronomePresetId"
        [options]: metronomePresets()
        [(ngModel)]: metronomePresetId
        optionLabel: "name"
        optionValue: "id"
        [showClear]: true
        [placeholder]: 'variation.inherit' | translate
        styleClass: "w-full"

  // Tonalidad + Patrón (two-column)
  div.row2
    div.field
      label {{ 'variation.key' | translate }}
      input pInputText name="key"
        [(ngModel)]: key

    div.field
      label {{ 'variation.pattern' | translate }}
      input pInputText name="pattern"
        [(ngModel)]: pattern

  // Strumming pattern (issue #546, ADR-0076)
  @if (exerciseType === 'strumming')
    div.field
      label for="field-var-strumming-pattern": i18n: 'variation.strumming_pattern'
      p-select inputId="field-var-strumming-pattern" name="strummingPatternId"
        [options]: strummingPatterns()
        [(ngModel)]: strummingPatternId
        optionLabel: "name"
        optionValue: "id"
        [filter]: true
        filterBy: "name"
        [showClear]: true
        [placeholder]: 'variation.inherit' | translate
        styleClass: "w-full"

  div.field
    label {{ 'variation.fingering' | translate }}
    input pInputText name="fingering"
      [(ngModel)]: fingering

  div.field
    label {{ 'variation.notes' | translate }}
    app-rich-text-editor name="notes" height="110px"
      [(ngModel)]: notes

  app-validation-summary
    [items]: pendingValidations

  div.form-actions
    span [pTooltip]="firstValidationMsg" tooltipPosition="top"
      p-button type="submit"
        [label]: 'variation.save' | translate
        [disabled]: !name.trim()
    p-button type="button" severity="secondary" [outlined]="true"
      [label]: 'variation.cancel' | translate
      (onClick): cancelled.emit()
```

`field-var-metronome-preset` and its `p-select` were moved here — next to Dificultad and BPM — from a standalone full-width field further down the form, matching the same "belongs next to the other tempo field" reasoning as `ExerciseFormBaseFieldsComponent` (see `specs/ui/exercise-form-base-fields.spec.md`).

## Interactions

- **ngOnInit()**: `await metronomePresetService.getAll()` → `metronomePresets.set(...)`. Then, only if `variationToEdit` is set: copies every field from it onto the plain component fields (`description`/`key`/`pattern`/`fingering`/`notes` default to `''` via `?? ''` when null on the source; `difficulty`/`bpm`/`metronomePresetId` copy through as-is, including `null`).
- **submit()**: no-op if `name.trim()` is empty. Otherwise emits `saved` with:
  ```typescript
  {
    name: name.trim(),
    description: editorValue(description),
    difficulty,
    bpm,
    key: key || null,
    pattern: pattern || null,
    fingering: fingering || null,
    notes: editorValue(notes),
    metronomePresetId,
    // only when exerciseType === 'strumming'
    payload: { ...variationToEdit?.payload, version: 1, strummingPatternId },
  }
  ```
  Then, only in create mode (`!variationToEdit`), calls `reset()` to clear every field back to its initial value (including `metronomePresetId = null`) so the form is ready for another entry. In edit mode nothing is reset — the parent unmounts the form after handling `saved`.
- **editorValue(html)** (private): the rich-text editor's empty state is the literal string `'<p><br></p>'`, not `''` — both are normalized to `null` so an untouched/cleared rich-text field submits `null`, not empty markup.
- **cancelled**: purely an output — no internal state change on click. The parent decides what "cancel" means (hide the form).

## Layout

### Three-column row (Dificultad + BPM + Preset de metrónomo)

```css
.row3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 12px;
}
```

Three equal columns. No dedicated mobile override exists on this component today — it renders inside `ExerciseDetailComponent`'s `.variation-form` wrapper (`max-width: 480px`, no breakpoint-specific reflow), so at that width the three `p-inputnumber`/`p-select` fields are visibly tight but functional. Accepted trade-off for consistency with the equivalent Exercise-form row rather than introducing a one-off 2-row layout just for this component.

### Two-column row (Tonalidad + Patrón)

```css
.row2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
```

Unaffected by the metronome preset addition — `.row3` is a separate class, not a resize of `.row2` (reusing `.row2` for three items would leave an uneven empty gap since `1fr 1fr` only allocates two tracks).

## Responsive

No component-level media queries. The parent (`ExerciseDetailComponent`) wraps every instance in `.variation-form` (`max-width: 480px`) — see "Layout" above for how `.row3` behaves at that width. No separate mobile behavior beyond what that fixed max-width already produces at any viewport.

## Loading state

None — `metronomePresets` starts as an empty array and the `p-select` simply shows no options until `ngOnInit()`'s fetch resolves (typically near-instant, no skeleton). No loading indicator for the "fill from `variationToEdit`" path either — `variationToEdit` is always already-loaded data by the time this component mounts (the parent only sets it once its own `variations` signal is populated).

## Empty states

Not applicable — this is a form, not a list. See `specs/ui/exercise-detail.spec.md` for `VariationListComponent`'s empty state ("No hay variaciones.").

## CSS classes (component-scoped)

```css
.vform {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
}
.vform-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 4px 0;
}
.row2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.row3 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 12px;
}
.form-actions {
  display: flex;
  gap: 8px;
  padding-top: 8px;
}
```

`.field` is not defined locally — it's a global convention class shared with `ExerciseFormBaseFieldsComponent` and others (`display: flex; flex-direction: column; gap: 4px`), defined once at the app-shell/global stylesheet level.

## i18n keys

| Key                                  | Spanish                                                               |
| ------------------------------------ | --------------------------------------------------------------------- |
| `variation.add`                      | Nueva variación                                                       |
| `variation.edit`                     | Editar variación                                                      |
| `variation.name`                     | Nombre                                                                |
| `variation.description`              | Descripción                                                           |
| `variation.difficulty`               | Dificultad                                                            |
| `variation.bpm`                      | BPM                                                                   |
| `variation.key`                      | Tonalidad                                                             |
| `variation.pattern`                  | Patrón                                                                |
| `variation.strumming_pattern`        | Patrón de rasgueo                                                     |
| `variation.fingering`                | Digitación                                                            |
| `variation.notes`                    | Notas                                                                 |
| `variation.inherit`                  | hereda del ejercicio                                                  |
| `variation.save`                     | Guardar                                                               |
| `variation.cancel`                   | Cancelar                                                              |
| `exercise.field.metronome_preset`    | Preset de metrónomo (reused, see `exercise-form-base-fields.spec.md`) |
| `validation.variation.name_required` | El nombre de la variación es obligatorio                              |

## Validation

Single rule, gates the "Guardar" button (`[disabled]="!name.trim()"`) and drives `app-validation-summary`:

| Field  | fieldId          | Condition              | Message key                          |
| ------ | ---------------- | ---------------------- | ------------------------------------ |
| `name` | `field-var-name` | `name.trim()` is empty | `validation.variation.name_required` |

Visibility gating (`pendingValidations` getter): hidden until `ngForm.dirty` in create mode; shown immediately in edit mode (so opening the form to edit an already-invalid-somehow record surfaces the error without requiring a touch first — though in practice `name` can't already be blank on a persisted Variation, this matches the same "immediate in edit mode" convention used elsewhere in the app, e.g. `MetronomePresetFormPageComponent`).

## Overrides (ADR-0080)

For `fretboard_notes`: `app-config-overrides` with `inherited` = drill ← exercise overrides and `value` = the variation `payload.overrides`. Payload `{ version: 1, overrides? }`.
