import { Component, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Dialog } from 'primeng/dialog'
import { SelectButton } from 'primeng/selectbutton'
import { InputNumber } from 'primeng/inputnumber'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import type { Exercise } from '../../domain/exercise'

export type DurationChoice = 5 | 10 | 15 | 30 | 'custom' | 'indefinite'

export interface QuickPracticeDuration {
  mode: 'timed' | 'indefinite'
  seconds: number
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
  imports: [FormsModule, TranslatePipe, Dialog, SelectButton, InputNumber, Button, Message],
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
      [style]="{ width: '420px', maxWidth: '95vw' }"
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
            <label class="form-label" for="field-custom-minutes">{{
              'quick_practice.duration_dialog.custom_label' | translate
            }}</label>
            <p-inputnumber
              inputId="field-custom-minutes"
              [ngModel]="customMinutes()"
              (ngModelChange)="customMinutes.set($event)"
              [min]="1"
              [max]="180"
              suffix=" min"
              [showButtons]="true"
              buttonLayout="stacked"
            />
            @if (!isCustomValid() && customMinutes() !== null) {
              <p-message severity="error">{{
                'quick_practice.duration_dialog.custom_invalid' | translate
              }}</p-message>
            }
          </div>
        }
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
  readonly customMinutes = signal<number | null>(null)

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

  readonly isCustomValid = computed(() => {
    const m = this.customMinutes()
    return m !== null && Number.isInteger(m) && m > 0
  })

  readonly canConfirm = computed(() =>
    this.durationChoice() === 'custom' ? this.isCustomValid() : true,
  )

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
    const duration: QuickPracticeDuration =
      choice === 'indefinite'
        ? { mode: 'indefinite', seconds: 0 }
        : choice === 'custom'
          ? { mode: 'timed', seconds: this.customMinutes()! * 60 }
          : { mode: 'timed', seconds: choice * 60 }
    this.confirmed.emit(duration)
    this.visibleChange.emit(false)
    this.resetState()
  }

  private resetState(): void {
    this.durationChoice.set(15)
    this.customMinutes.set(null)
  }
}
