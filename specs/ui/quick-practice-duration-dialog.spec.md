# QuickPracticeDurationDialogComponent

## Metadata

- **Type**: dialog
- **Selector**: `app-quick-practice-duration-dialog`
- **File**: `frontend/src/app/infrastructure/practices/quick-practice-duration-dialog.component.ts`
- **Used by**: `quick-practice-page` (see `specs/ui/quick-practice-page.spec.md`)

## Purpose

Pregunta la duración de la sesión antes de arrancar una Quick Practice: un preset, un valor personalizado, o "sin límite" — y, opcionalmente, si activar el Pre-Start Countdown (mismo mecanismo que ya existe para Practice Templates, ADR-0049) ya que una Quick Practice no tiene plantilla de la que heredarlo. Ver `CONTEXT.md`'s **Quick Practice** / **Planned Exercise**'s `plannedDurationMode`, y `docs/adr/0067-quick-practice-single-exercise-sessions.md`.

## Types

```ts
export type DurationChoice = 5 | 10 | 15 | 30 | 'custom' | 'indefinite'

export interface QuickPracticeDuration {
  mode: 'timed' | 'indefinite'
  seconds: number // 0 when mode === 'indefinite'
  preStartCountdownSeconds: number // 0 = disabled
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
readonly customSeconds = signal<number>(300) // 5 min default, seconds directly (app-duration-stepper-input's own unit)
readonly preStartCountdownEnabled = signal(false)
readonly preStartCountdownSeconds = signal(3)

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

// app-duration-stepper-input enforces its own [min] internally (never emits
// below it), so 'custom' is only ever invalid before the signal's initial
// default resolves — kept as a computed guard anyway, not assumed.
readonly canConfirm = computed(
  () => this.durationChoice() !== 'custom' || this.customSeconds() > 0,
)

private readonly t = inject(TranslateService)
```

`durationChoice` defaults to `15` (not `'indefinite'` and not unset) — a Quick Practice is, by definition, meant to be started with as little friction as possible; a pre-selected sensible default (15 min, the midpoint preset) means the common case is a single click on "Empezar", while "sin límite"/"personalizado" stay one click away for when the default doesn't fit. `preStartCountdownEnabled` defaults to `false` — a Quick Practice has no Template to inherit a non-zero value from, so it starts disabled, matching a fresh Template's own default (0 = disabled).

## Template

```
p-dialog
  [visible]="visible()"
  (visibleChange)="onVisibleChange($event)"
  [modal]="true"
  [draggable]="false"
  [style]="{ width: '680px', maxWidth: '95vw' }"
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
        label.form-label  {{ 'quick_practice.duration_dialog.custom_label' | translate }}
        app-duration-stepper-input
          [seconds]="customSeconds()"
          (secondsChange)="customSeconds.set($event)"
          [stepSeconds]="60"
          [min]="1"
          [tooltip]="'quick_practice.duration_dialog.custom_label' | translate"
          [inputAriaLabel]="'quick_practice.duration_dialog.custom_label' | translate"
          [decreaseAriaLabel]="'quick_practice.duration_dialog.custom_decrease' | translate"
          [increaseAriaLabel]="'quick_practice.duration_dialog.custom_increase' | translate"
    }

    div.field
      div.countdown-toggle-row
        (click): onCountdownToggleRowClick($event)
        p-toggleswitch
          [ngModel]="preStartCountdownEnabled()"
          (ngModelChange)="preStartCountdownEnabled.set($event)"
          [ariaLabel]="'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate"
        span.countdown-toggle-row__label  {{ 'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate }}
      @if (preStartCountdownEnabled()) {
        p-inputnumber
          [ngModel]="preStartCountdownSeconds()"
          (ngModelChange)="preStartCountdownSeconds.set($event)"
          [min]="1"
          [max]="10"
          suffix=" s"
          [showButtons]="true"
          buttonLayout="stacked"
          [ariaLabel]="'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate"
      }

  ng-template pTemplate="footer"
    p-button [text] severity="secondary"
      label="{{ 'quick_practice.duration_dialog.cancel' | translate }}"
      (onClick)="onCancel()"
    p-button
      icon="pi pi-play"
      label="{{ 'quick_practice.duration_dialog.confirm' | translate }}"
      [disabled]="!canConfirm()"
      (onClick)="onConfirm()"
```

The Pre-Start Countdown field is always offered, independent of `durationChoice()` (including `'indefinite'`) — the countdown ring happens before the exercise's own timer/logic starts, so it's orthogonal to whether the exercise itself has a duration limit.

**Custom field control** (issue: "Personalizado no se muestra completo"): originally a raw `p-inputnumber` in minutes with a 1-180 range. Bug-fixed to reuse `app-duration-stepper-input` (`frontend/src/app/infrastructure/shared/`) — the same shared MM:SS stepper already used by `practice-template-block-editor` and the Looper form — working directly in seconds, consistent with the rest of the domain (`plannedDurationSeconds`). The Pre-Start Countdown field deliberately does **not** use this component: its 0–10 second range is the same control PrimeNG-inputnumber pattern already established by the Practice Template form (`template-form-page.component.ts`'s own `preStartCountdownSeconds` field) — MM:SS formatting would be visually odd for a single/double-digit value.

## Interactions

- **`onVisibleChange(value: boolean): void`**: `visibleChange.emit(value)`; if `value === false` (dialog closed via backdrop/Escape, not via the Cancelar button), also calls `resetState()` — closing the dialog by any means always leaves it clean for the next Exercise.
- **`onCancel(): void`**: `visibleChange.emit(false)`, then `resetState()`.
- **`onConfirm(): void`**: guard `if (!canConfirm()) return`. Builds the payload:
  ```ts
  const choice = this.durationChoice()
  const seconds =
    choice === 'indefinite' ? 0 : choice === 'custom' ? this.customSeconds() : choice * 60
  const duration: QuickPracticeDuration = {
    mode: choice === 'indefinite' ? 'indefinite' : 'timed',
    seconds,
    preStartCountdownSeconds: this.preStartCountdownEnabled() ? this.preStartCountdownSeconds() : 0,
  }
  this.confirmed.emit(duration)
  this.visibleChange.emit(false)
  this.resetState()
  ```
- **`resetState(): void`**: `durationChoice.set(15); customSeconds.set(300); preStartCountdownEnabled.set(false); preStartCountdownSeconds.set(3)` — restores every default for the next time the dialog opens (on a different Exercise).
- **`onCountdownToggleRowClick(event: MouseEvent): void`**: `if (isToggleSwitchTarget(event)) return; this.preStartCountdownEnabled.update(v => !v)` (`isToggleSwitchTarget` from `frontend/src/app/infrastructure/shared/toggle-switch.util.ts`). Bug fix, ADR-0062: `p-toggleswitch` must never be wrapped directly in a native `<label>` — clicking it then double-fires (native label→control forwarding, plus the switch's own host `(click)` listener on the same bubbling click) and the two toggles cancel out, so a real mouse click silently no-ops. `.countdown-toggle-row` is a plain `div` with this click handler instead, same pattern already established by `exercises-page`'s "Solo favoritos"/"Mostrar archivados" rows (`onWarmupToggleRowClick` et al.) — clicking the switch itself is skipped here (the switch's own listener already handles it), clicking anywhere else in the row (the label text) toggles via this handler.
- **`ngOnChanges` / effect on `exercise()`**: not needed — the dialog carries no per-exercise state beyond its own signals, and `resetState()` already runs on every close, so a freshly-opened dialog is always at its default regardless of which Exercise it's opened for next.

## Layout

```
┌──────────────────────────────────────────────────────────────────┐
│ ¿Cuánto quieres practicar?                                   [x] │  ← p-dialog header
│ Escalas de Do mayor                                               │  ← exercise name
│                                                                    │
│ Duración                                                          │
│ [5 min][10 min][15 min][30 min][Personalizado][Sin límite]        │  ← p-selectbutton, one row at 680px
│                                                                    │
│ (si "Personalizado") Duración (MM:SS): [-] 05:00 [+]              │  ← app-duration-stepper-input
│                                                                    │
│ [toggle] Activar cuenta atrás antes de empezar                    │
│ (si activo)                              [-] 3 s [+]              │  ← p-inputnumber, 1-10
│                                                                    │
│                                         [Cancelar] [▶ Empezar]    │  ← footer
└──────────────────────────────────────────────────────────────────┘
```

### Section body

Padding: `24px`. Field gap: `16px`. `.duration-dialog__exercise-name`: `text-base`, weight 600, `var(--text-color-secondary)` — identifies which Exercise is about to be practiced, since the dialog itself carries no other reference to it. `.countdown-toggle-row`: `display: flex; align-items: center; gap: 10px`.

## Responsive

| Element                  | Mobile (< 768px)                                 | Desktop (≥ 768px)                                               |
| ------------------------ | ------------------------------------------------ | --------------------------------------------------------------- |
| Dialog width             | `95vw`                                           | `680px`                                                         |
| `p-selectbutton` options | wraps as needed (`flex-wrap: wrap` on the group) | single row — all 6 options fit their natural width within 680px |
| Footer buttons           | full-width, stacked (Cancelar above Confirmar)   | inline, right-aligned                                           |

`flex-wrap: wrap` on `.p-selectbutton` is a safety net, not the primary mechanism — see the bug note above. Without it, a squeeze (narrow viewport, a long future translation) would shrink options below their natural width and clip an unbroken word instead of wrapping the whole option to the next line.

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

.countdown-toggle-row {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.countdown-toggle-row__label {
  font-size: var(--text-sm);
  color: var(--text-color);
}

/* Bug fix: the preset group used to shrink every option (including
 * "Personalizado", the longest label) to fit one row in a 420px-wide
 * dialog, clipping text that didn't fit even after shrinking. The dialog
 * is wide enough (680px) for all 6 options at their natural width on one
 * row now; flex-wrap stays as a safety net for a narrower viewport
 * (maxWidth: 95vw caps the dialog below 680px there). */
:host ::ng-deep .p-selectbutton {
  flex-wrap: wrap;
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

| Key                                                         | Spanish                               |
| ----------------------------------------------------------- | ------------------------------------- |
| `quick_practice.duration_dialog.title`                      | ¿Cuánto quieres practicar?            |
| `quick_practice.duration_dialog.duration_label`             | Duración                              |
| `quick_practice.duration_dialog.preset_5`                   | 5 min                                 |
| `quick_practice.duration_dialog.preset_10`                  | 10 min                                |
| `quick_practice.duration_dialog.preset_15`                  | 15 min                                |
| `quick_practice.duration_dialog.preset_30`                  | 30 min                                |
| `quick_practice.duration_dialog.custom`                     | Personalizado                         |
| `quick_practice.duration_dialog.indefinite`                 | Sin límite                            |
| `quick_practice.duration_dialog.custom_label`               | Duración (MM:SS)                      |
| `quick_practice.duration_dialog.custom_decrease`            | Restar un minuto                      |
| `quick_practice.duration_dialog.custom_increase`            | Sumar un minuto                       |
| `quick_practice.duration_dialog.pre_start_countdown_toggle` | Activar cuenta atrás antes de empezar |
| `quick_practice.duration_dialog.cancel`                     | Cancelar                              |
| `quick_practice.duration_dialog.confirm`                    | Empezar                               |

## Validation

No usa `<app-validation-summary>` (reservado para formularios completos, ver DESIGN.md):

- El botón "Empezar" (`p-button` primario del footer) permanece `[disabled]` mientras `durationChoice() === 'custom' && customSeconds() <= 0` — en la práctica inalcanzable, ya que `app-duration-stepper-input` nunca emite por debajo de su propio `[min]`.
- El campo de Pre-Start Countdown no tiene estado inválido: `p-inputnumber [min]="1" [max]="10"`Clamps internamente.
