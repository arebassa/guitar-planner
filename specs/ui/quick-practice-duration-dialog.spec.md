# QuickPracticeDurationDialogComponent

## Metadata

- **Type**: dialog
- **Selector**: `app-quick-practice-duration-dialog`
- **File**: `frontend/src/app/infrastructure/practices/quick-practice-duration-dialog.component.ts`
- **Used by**: `quick-practice-page` (see `specs/ui/quick-practice-page.spec.md`)

## Purpose

Pregunta la duración de la sesión antes de arrancar una Quick Practice: un preset, un valor personalizado en minutos, o "sin límite". Ver `CONTEXT.md`'s **Quick Practice** / **Planned Exercise**'s `plannedDurationMode`, y `docs/adr/0067-quick-practice-single-exercise-sessions.md`.

## Types

```ts
export type DurationChoice = 5 | 10 | 15 | 30 | 'custom' | 'indefinite'

export interface QuickPracticeDuration {
  mode: 'timed' | 'indefinite'
  seconds: number // 0 when mode === 'indefinite'
}
```

## Inputs / Outputs

```ts
visible = input.required<boolean>()
exercise = input<Exercise | null>(null)
readonly visibleChange = output<boolean>() // banana-in-a-box with [(visible)]
readonly confirmed = output<QuickPracticeDuration>()
```

## State

```ts
readonly durationChoice = signal<DurationChoice>(15) // default preset — see Interactions' resetState()
readonly customMinutes = signal<number | null>(null)

readonly presets: { value: 5 | 10 | 15 | 30; labelKey: string }[] = [
  { value: 5, labelKey: 'quick_practice.duration_dialog.preset_5' },
  { value: 10, labelKey: 'quick_practice.duration_dialog.preset_10' },
  { value: 15, labelKey: 'quick_practice.duration_dialog.preset_15' },
  { value: 30, labelKey: 'quick_practice.duration_dialog.preset_30' },
]

readonly selectButtonOptions = computed(() => [
  ...this.presets.map((p) => ({ label: this.t.instant(p.labelKey), value: p.value as DurationChoice })),
  { label: this.t.instant('quick_practice.duration_dialog.custom'), value: 'custom' as DurationChoice },
  { label: this.t.instant('quick_practice.duration_dialog.indefinite'), value: 'indefinite' as DurationChoice },
])

readonly isCustomValid = computed(() => {
  const m = this.customMinutes()
  return m !== null && Number.isInteger(m) && m > 0
})

readonly canConfirm = computed(() =>
  this.durationChoice() === 'custom' ? this.isCustomValid() : true,
)

private readonly t = inject(TranslateService)
```

`durationChoice` defaults to `15` (not `'indefinite'` and not unset) — a Quick Practice is, by definition, meant to be started with as little friction as possible; a pre-selected sensible default (15 min, the midpoint preset) means the common case is a single click on "Empezar", while "sin límite"/"personalizado" stay one click away for when the default doesn't fit.

## Template

```
p-dialog
  [visible]="visible()"
  (visibleChange)="onVisibleChange($event)"
  [modal]="true"
  [draggable]="false"
  [style]="{ width: '420px', maxWidth: '95vw' }"
  header="{{ 'quick_practice.duration_dialog.title' | translate }}"

  div.duration-dialog__body
    @if (exercise(); as ex) {
      p.duration-dialog__exercise-name  {{ ex.name }}
    }

    div.field
      label.form-label  {{ 'quick_practice.duration_dialog.duration_label' | translate }}
      p-selectbutton
        [options]="selectButtonOptions()"
        optionLabel="label"
        optionValue="value"
        [ngModel]="durationChoice()"
        (ngModelChange)="durationChoice.set($event)"

    @if (durationChoice() === 'custom') {
      div.field
        label.form-label [attr.for]="'field-custom-minutes'"  {{ 'quick_practice.duration_dialog.custom_label' | translate }}
        p-inputnumber
          id="field-custom-minutes"
          [ngModel]="customMinutes()"
          (ngModelChange)="customMinutes.set($event)"
          [min]="1"
          [max]="180"
          suffix=" min"
          [showButtons]="true"
          buttonLayout="stacked"
        @if (!isCustomValid() && customMinutes() !== null) {
          p-message severity="error" [text]="'quick_practice.duration_dialog.custom_invalid' | translate"
        }
    }

  ng-template pTemplate="footer"
    p-button [text]="true" severity="secondary"
      label="{{ 'quick_practice.duration_dialog.cancel' | translate }}"
      (onClick)="onCancel()"
    p-button
      icon="pi pi-play"
      label="{{ 'quick_practice.duration_dialog.confirm' | translate }}"
      [disabled]="!canConfirm()"
      (onClick)="onConfirm()"
```

## Interactions

- **`onVisibleChange(value: boolean): void`**: `visibleChange.emit(value)`; if `value === false` (dialog closed via backdrop/Escape, not via the Cancelar button), also calls `resetState()` — closing the dialog by any means always leaves it clean for the next Exercise.
- **`onCancel(): void`**: `visibleChange.emit(false)`, then `resetState()`.
- **`onConfirm(): void`**: guard `if (!canConfirm()) return`. Builds the payload:
  ```ts
  const choice = this.durationChoice()
  const duration: QuickPracticeDuration =
    choice === 'indefinite'
      ? { mode: 'indefinite', seconds: 0 }
      : choice === 'custom'
        ? { mode: 'timed', seconds: this.customMinutes()! * 60 }
        : { mode: 'timed', seconds: choice * 60 }
  this.confirmed.emit(duration)
  this.visibleChange.emit(false)
  this.resetState()
  ```
- **`resetState(): void`**: `durationChoice.set(15); customMinutes.set(null)` — restores the default preset for the next time the dialog opens (on a different Exercise).
- **`ngOnChanges` / effect on `exercise()`**: not needed — the dialog carries no per-exercise state beyond the duration choice itself, and `resetState()` already runs on every close, so a freshly-opened dialog is always at its default regardless of which Exercise it's opened for next.

## Layout

```
┌──────────────────────────────────────────┐
│ ¿Cuánto quieres practicar?            [x] │  ← p-dialog header
│ Escalas de Do mayor                       │  ← exercise name
│                                            │
│ Duración                                  │
│ [5 min][10 min][15 min][30 min][Personal.][Sin límite] │  ← p-selectbutton
│                                            │
│ (si "Personalizado") Minutos: [__] min    │  ← p-inputnumber, solo si custom
│                                            │
│                     [Cancelar] [▶ Empezar]│  ← footer
└──────────────────────────────────────────┘
```

### Section body

Padding: `24px`. Field gap: `16px`. `.duration-dialog__exercise-name`: `text-base`, weight 600, `var(--text-color-secondary)` — identifies which Exercise is about to be practiced, since the dialog itself carries no other reference to it.

## Responsive

| Element                  | Mobile (< 768px)                               | Desktop (≥ 768px)     |
| ------------------------ | ---------------------------------------------- | --------------------- |
| Dialog width             | `95vw`                                         | `420px`               |
| `p-selectbutton` options | wrap to 2 rows (3 options per row)             | single row, 6 options |
| Footer buttons           | full-width, stacked (Cancelar above Confirmar) | inline, right-aligned |

## Loading state

No aplica — no carga datos remotos, `exercise()` llega ya resuelto desde la página que lo abre.

## Empty states

No aplica.

## CSS classes (component-scoped)

```css
.duration-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px 0;
}

.duration-dialog__exercise-name {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--text-color-secondary);
  margin: 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: var(--text-sm);
  color: var(--text-color-secondary);
}

@media (max-width: 767px) {
  .duration-dialog__body :global(.p-selectbutton) {
    flex-wrap: wrap;
  }
}
```

Footer button layout (stacked full-width on mobile) is handled via `p-dialog`'s own footer template — add:

```css
:host ::ng-deep .p-dialog-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

@media (max-width: 767px) {
  :host ::ng-deep .p-dialog-footer {
    flex-direction: column-reverse;
  }
  :host ::ng-deep .p-dialog-footer .p-button {
    width: 100%;
  }
}
```

## i18n keys

| Key                                             | Spanish                       |
| ----------------------------------------------- | ----------------------------- |
| `quick_practice.duration_dialog.title`          | ¿Cuánto quieres practicar?    |
| `quick_practice.duration_dialog.duration_label` | Duración                      |
| `quick_practice.duration_dialog.preset_5`       | 5 min                         |
| `quick_practice.duration_dialog.preset_10`      | 10 min                        |
| `quick_practice.duration_dialog.preset_15`      | 15 min                        |
| `quick_practice.duration_dialog.preset_30`      | 30 min                        |
| `quick_practice.duration_dialog.custom`         | Personalizado                 |
| `quick_practice.duration_dialog.indefinite`     | Sin límite                    |
| `quick_practice.duration_dialog.custom_label`   | Minutos                       |
| `quick_practice.duration_dialog.custom_invalid` | Introduce una duración válida |
| `quick_practice.duration_dialog.cancel`         | Cancelar                      |
| `quick_practice.duration_dialog.confirm`        | Empezar                       |

## Validation

No usa `<app-validation-summary>` (reservado para formularios completos, ver DESIGN.md) — validación puntual de un único campo condicional:

- El botón "Empezar" (`p-button` primario del footer) permanece `[disabled]` mientras `durationChoice() === 'custom' && !isCustomValid()`.
- Un `p-message severity="error"` inline bajo el campo muestra `quick_practice.duration_dialog.custom_invalid` en cuanto el usuario ha escrito algo no válido (`customMinutes() !== null && !isCustomValid()`) — no antes de que toque el campo, para no mostrar error en el primer render.
