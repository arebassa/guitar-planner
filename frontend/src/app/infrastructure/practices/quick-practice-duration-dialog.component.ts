import { Component, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Dialog } from 'primeng/dialog'
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import { InputNumber } from 'primeng/inputnumber'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { DurationStepperInputComponent } from '../shared/duration-stepper-input.component'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'
import type { Exercise } from '../../domain/exercise'

export type DurationChoice = 5 | 10 | 15 | 30 | 'custom' | 'indefinite'

export interface QuickPracticeDuration {
  mode: 'timed' | 'indefinite'
  seconds: number
  preStartCountdownSeconds: number
}

const PRESETS: { value: 5 | 10 | 15 | 30; labelKey: string }[] = [
  { value: 5, labelKey: 'quick_practice.duration_dialog.preset_5' },
  { value: 10, labelKey: 'quick_practice.duration_dialog.preset_10' },
  { value: 15, labelKey: 'quick_practice.duration_dialog.preset_15' },
  { value: 30, labelKey: 'quick_practice.duration_dialog.preset_30' },
]

/**
 * Asks the session's duration before a Quick Practice starts — a preset, a
 * custom value, or "sin límite" (ADR-0067). Carries no per-Exercise state
 * beyond the duration choice itself; resetState() runs on every close so a
 * freshly-opened dialog is always back at its default. See
 * specs/ui/quick-practice-duration-dialog.spec.md.
 */
@Component({
  selector: 'app-quick-practice-duration-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Dialog,
    SelectButton,
    Button,
    InputNumber,
    ToggleSwitch,
    DurationStepperInputComponent,
  ],
  styles: [
    `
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

      /* The preset group used to shrink every option (including
       * "Personalizado", the longest label) to fit one row in a 420px-wide
       * dialog, clipping text that didn't fit even after shrinking. The
       * dialog is now wide enough (680px) for all 6 options at their
       * natural width on one row; flex-wrap stays as a safety net so a
       * narrow viewport (maxWidth: 95vw caps the dialog below 680px there)
       * wraps to a second row instead of squeezing/clipping again. */
      :host ::ng-deep .p-selectbutton {
        flex-wrap: wrap;
      }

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
    `,
  ],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onVisibleChange($event)"
      [modal]="true"
      [draggable]="false"
      [style]="{ width: '680px', maxWidth: '95vw' }"
      [header]="'quick_practice.duration_dialog.title' | translate"
    >
      <div class="duration-dialog__body">
        @if (exercise(); as ex) {
          <p class="duration-dialog__exercise-name">{{ ex.name }}</p>
        }

        <div class="field">
          <label class="form-label">{{
            'quick_practice.duration_dialog.duration_label' | translate
          }}</label>
          <p-selectbutton
            [options]="selectButtonOptions()"
            optionLabel="label"
            optionValue="value"
            [ngModel]="durationChoice()"
            (ngModelChange)="durationChoice.set($event)"
          />
        </div>

        @if (durationChoice() === 'custom') {
          <div class="field">
            <label class="form-label">{{
              'quick_practice.duration_dialog.custom_label' | translate
            }}</label>
            <app-duration-stepper-input
              [seconds]="customSeconds()"
              (secondsChange)="customSeconds.set($event)"
              [stepSeconds]="60"
              [min]="1"
              [tooltip]="'quick_practice.duration_dialog.custom_label' | translate"
              [inputAriaLabel]="'quick_practice.duration_dialog.custom_label' | translate"
              [decreaseAriaLabel]="'quick_practice.duration_dialog.custom_decrease' | translate"
              [increaseAriaLabel]="'quick_practice.duration_dialog.custom_increase' | translate"
            />
          </div>
        }

        <div class="field">
          <div class="countdown-toggle-row" (click)="onCountdownToggleRowClick($event)">
            <p-toggleswitch
              [ngModel]="preStartCountdownEnabled()"
              (ngModelChange)="preStartCountdownEnabled.set($event)"
              [ariaLabel]="'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate"
            />
            <span class="countdown-toggle-row__label">{{
              'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate
            }}</span>
          </div>
          @if (preStartCountdownEnabled()) {
            <p-inputnumber
              [ngModel]="preStartCountdownSeconds()"
              (ngModelChange)="preStartCountdownSeconds.set($event)"
              [min]="1"
              [max]="10"
              suffix=" s"
              [showButtons]="true"
              buttonLayout="stacked"
              [ariaLabel]="'quick_practice.duration_dialog.pre_start_countdown_toggle' | translate"
            />
          }
        </div>
      </div>

      <ng-template #footer>
        <p-button
          [text]="true"
          severity="secondary"
          [label]="'quick_practice.duration_dialog.cancel' | translate"
          (onClick)="onCancel()"
        />
        <p-button
          icon="pi pi-play"
          [label]="'quick_practice.duration_dialog.confirm' | translate"
          [disabled]="!canConfirm()"
          (onClick)="onConfirm()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class QuickPracticeDurationDialogComponent {
  private readonly t = inject(TranslateService)

  readonly visible = input.required<boolean>()
  readonly exercise = input<Exercise | null>(null)
  readonly visibleChange = output<boolean>()
  readonly confirmed = output<QuickPracticeDuration>()

  readonly durationChoice = signal<DurationChoice>(15)
  readonly customSeconds = signal<number>(300)
  readonly preStartCountdownEnabled = signal(false)
  readonly preStartCountdownSeconds = signal(3)

  readonly selectButtonOptions = computed(() => [
    ...PRESETS.map((p) => ({
      label: this.t.instant(p.labelKey),
      value: p.value as DurationChoice,
    })),
    {
      label: this.t.instant('quick_practice.duration_dialog.custom'),
      value: 'custom' as DurationChoice,
    },
    {
      label: this.t.instant('quick_practice.duration_dialog.indefinite'),
      value: 'indefinite' as DurationChoice,
    },
  ])

  // app-duration-stepper-input enforces its own [min] internally (never
  // emits below it), so a 'custom' choice is only ever invalid before the
  // signal's initial default resolves — kept as a computed guard anyway,
  // not assumed, since nothing stops a future change from breaking that.
  readonly canConfirm = computed(
    () => this.durationChoice() !== 'custom' || this.customSeconds() > 0,
  )

  onCountdownToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.preStartCountdownEnabled.update((v) => !v)
  }

  onVisibleChange(value: boolean): void {
    this.visibleChange.emit(value)
    if (!value) this.resetState()
  }

  onCancel(): void {
    this.visibleChange.emit(false)
    this.resetState()
  }

  onConfirm(): void {
    if (!this.canConfirm()) return
    const choice = this.durationChoice()
    const seconds =
      choice === 'indefinite' ? 0 : choice === 'custom' ? this.customSeconds() : choice * 60
    const duration: QuickPracticeDuration = {
      mode: choice === 'indefinite' ? 'indefinite' : 'timed',
      seconds,
      preStartCountdownSeconds: this.preStartCountdownEnabled()
        ? this.preStartCountdownSeconds()
        : 0,
    }
    this.confirmed.emit(duration)
    this.visibleChange.emit(false)
    this.resetState()
  }

  private resetState(): void {
    this.durationChoice.set(15)
    this.customSeconds.set(300)
    this.preStartCountdownEnabled.set(false)
    this.preStartCountdownSeconds.set(3)
  }
}
