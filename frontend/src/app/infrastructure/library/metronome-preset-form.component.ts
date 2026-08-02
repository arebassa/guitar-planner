import { Component, EventEmitter, Injector, Input, OnInit, Output, inject } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { NgClass } from '@angular/common'
import { FormControl, FormsModule, ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { ConfirmationService } from 'primeng/api'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { FloatLabel } from 'primeng/floatlabel'
import { InputNumber } from 'primeng/inputnumber'
import { InputText } from 'primeng/inputtext'
import { SelectButton } from 'primeng/selectbutton'
import type { SelectButtonChangeEvent } from 'primeng/selectbutton'
import { ToggleButton } from 'primeng/togglebutton'
import { map, merge, startWith } from 'rxjs'
import type { MetronomeBeat, MetronomePresetMode } from '../../domain/metronome-preset'
import {
  TIME_SIGNATURE_OPTIONS,
  SUBDIVISION_OPTIONS,
  SOUND_OPTIONS,
  EVERY_PULSE_OPTIONS,
  RAMP_MODE_OPTIONS,
  RAMP_TRIGGER_OPTIONS,
  SOUND_LEGEND,
  beatsFromBasic,
  basicFromBeats,
  approximateBasicFromBeats,
  cycleCell,
  resizePulse,
  resizeBar,
  cellIcon,
  createMetronomePresetFormControls,
} from './metronome-preset-form.utils'

const MODE_OPTIONS: { value: MetronomePresetMode; label: string }[] = [
  { value: 'basic', label: 'Básico' },
  { value: 'advanced', label: 'Avanzado' },
]

@Component({
  selector: 'app-metronome-preset-form',
  standalone: true,
  imports: [
    NgClass,
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    ConfirmDialog,
    FloatLabel,
    InputNumber,
    InputText,
    SelectButton,
    ToggleButton,
  ],
  providers: [ConfirmationService],
  styles: [
    `
      .metronome-preset-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .basic-editor,
      .advanced-editor,
      .ramp-section {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .fields-compact-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      @media (max-width: 767px) {
        .fields-compact-row {
          grid-template-columns: 1fr;
        }
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .field-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .field-check-row--disabled {
        opacity: 0.6;
        pointer-events: none;
      }
      .pulse-grid {
        display: grid;
        gap: 12px;
        overflow-x: auto;
        padding-bottom: 4px;
      }
      .pulse-group {
        display: flex;
        flex-direction: column;
        gap: 4px;
        border-left: 2px solid var(--surface-border);
        padding-left: 8px;
        min-width: 64px;
      }
      .pulse-cells {
        display: grid;
        gap: 2px;
      }
      .grid-cell {
        min-height: 48px;
        min-width: 40px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        background: var(--surface-ground);
      }
      .grid-cell:hover:not(.grid-cell--readonly) {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }
      .grid-cell--readonly {
        cursor: default;
        opacity: 0.85;
      }
      .cell-icon {
        font-size: 16px;
        font-weight: bold;
      }
      .cell-silent .cell-icon {
        color: var(--text-color-secondary);
      }
      .cell-click .cell-icon,
      .cell-click\\! .cell-icon {
        color: var(--primary-color);
      }
      .cell-beep .cell-icon,
      .cell-beep\\! .cell-icon {
        color: var(--success-color);
      }
      .cell-wood .cell-icon,
      .cell-wood\\! .cell-icon {
        color: var(--warning-color);
      }
      .cell-cowbell .cell-icon,
      .cell-cowbell\\! .cell-icon {
        color: var(--danger-color, #e11d48);
      }
      .pattern-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
    `,
  ],
  template: `
    <p-confirmdialog />

    <div class="metronome-preset-form">
      <p-floatlabel>
        <input
          pInputText
          id="field-preset-name"
          [formControl]="ctrl('name')"
          (blur)="touched.emit()"
          style="width: 100%"
        />
        <label for="field-preset-name">{{ 'metronome_preset.field.name' | translate }}</label>
      </p-floatlabel>

      <div class="field">
        <label for="field-time-signature">{{
          'metronome_preset.field.time_signature' | translate
        }}</label>
        <p-selectbutton
          id="field-time-signature"
          [options]="timeSignatureOptions"
          [formControl]="ctrl('timeSignature')"
          (onChange)="touched.emit()"
        />
      </div>

      <div class="field">
        <label>{{ 'metronome_preset.field.mode' | translate }}</label>
        <p-selectbutton
          [options]="modeOptions"
          [formControl]="ctrl('mode')"
          (onChange)="onModeChange($event)"
        />
      </div>

      @if (formValue().mode === 'basic') {
        <div class="basic-editor">
          <div class="field">
            <label>{{ 'metronome_preset.basic.every_pulse' | translate }}</label>
            <p-selectbutton
              [options]="everyPulseOptions"
              [formControl]="ctrl('basicEveryPulse')"
              (onChange)="touched.emit()"
            />
          </div>

          <div class="field">
            <label>{{ 'metronome_preset.basic.subdivision' | translate }}</label>
            <p-selectbutton
              [options]="subdivisionOptions"
              [formControl]="ctrl('basicSubdivisionCount')"
              (onChange)="touched.emit()"
            />
          </div>

          <div class="field">
            <label>{{ 'metronome_preset.basic.sound' | translate }}</label>
            <p-selectbutton
              [options]="soundOptions"
              [formControl]="ctrl('basicSound')"
              (onChange)="touched.emit()"
            />
          </div>

          <div class="field-check-row" [class.field-check-row--disabled]="readonly">
            <p-togglebutton
              [formControl]="ctrl('basicAccentFirst')"
              onLabel="Sí"
              offLabel="No"
              (onChange)="touched.emit()"
            />
            <span>{{ 'metronome_preset.basic.accent_first' | translate }}</span>
          </div>
        </div>
      } @else {
        <div class="advanced-editor">
          <div
            class="pulse-grid"
            [style.grid-template-columns]="
              'repeat(' + formValue().beats.length + ', minmax(0, 1fr))'
            "
          >
            @for (beat of formValue().beats; track $index; let pulseIndex = $index) {
              <div class="pulse-group">
                <p-selectbutton
                  [options]="subdivisionOptions"
                  [ngModel]="beat.subdivisionCount"
                  [ngModelOptions]="{ standalone: true }"
                  [disabled]="readonly"
                  (onChange)="onResizePulse(pulseIndex, $event.value)"
                />
                <div
                  class="pulse-cells"
                  [style.grid-template-columns]="
                    'repeat(' + beat.subdivisionCount + ', minmax(0, 1fr))'
                  "
                >
                  @for (cell of beat.cells; track $index; let cellIndex = $index) {
                    <button
                      type="button"
                      class="grid-cell"
                      [ngClass]="'cell-' + cellKey(cell)"
                      [class.grid-cell--readonly]="readonly"
                      [disabled]="readonly"
                      (click)="!readonly && onCycleCell(pulseIndex, cellIndex)"
                    >
                      <span class="cell-icon">{{ cellIcon(cell) }}</span>
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <div class="pattern-legend">
            @for (entry of soundLegend; track entry.key) {
              <span class="legend-item">
                <span class="cell-icon">{{ entry.icon }}</span>
                <span>{{ entry.labelKey | translate }}</span>
              </span>
            }
          </div>
        </div>
      }

      <div class="field-check-row" [class.field-check-row--disabled]="readonly">
        <p-togglebutton
          [formControl]="ctrl('rampEnabled')"
          onLabel="Sí"
          offLabel="No"
          (onChange)="touched.emit()"
        />
        <span>{{ 'metronome_preset.ramp.enable' | translate }}</span>
      </div>

      @if (formValue().rampEnabled) {
        <div class="ramp-section">
          <div class="field">
            <label>{{ 'metronome_preset.ramp.mode' | translate }}</label>
            <p-selectbutton
              [options]="rampModeOptions"
              [formControl]="ctrl('rampMode')"
              (onChange)="touched.emit()"
            />
          </div>

          @if (formValue().rampMode === 'ceiling' || formValue().rampMode === 'floor') {
            <div class="field">
              <label for="field-ramp-offset">{{
                'metronome_preset.ramp.offset_bpm' | translate
              }}</label>
              <p-inputnumber
                id="field-ramp-offset"
                [formControl]="ctrl('rampOffsetBpm')"
                [min]="1"
                [max]="200"
                suffix=" bpm"
                (onInput)="touched.emit()"
              />
            </div>
          }

          @if (formValue().rampMode === 'manual') {
            <div class="fields-compact-row">
              <div class="field">
                <label for="field-ramp-start">{{
                  'metronome_preset.ramp.start_bpm' | translate
                }}</label>
                <p-inputnumber
                  id="field-ramp-start"
                  [formControl]="ctrl('startBpm')"
                  [min]="20"
                  [max]="300"
                  [step]="5"
                  suffix=" bpm"
                  (onInput)="touched.emit()"
                />
              </div>
              <div class="field">
                <label for="field-ramp-max">{{
                  'metronome_preset.ramp.max_bpm' | translate
                }}</label>
                <p-inputnumber
                  id="field-ramp-max"
                  [formControl]="ctrl('maxBpm')"
                  [min]="20"
                  [max]="300"
                  [step]="5"
                  suffix=" bpm"
                  (onInput)="touched.emit()"
                />
              </div>
            </div>
          }

          <div class="field">
            <label>{{ 'metronome_preset.ramp.trigger' | translate }}</label>
            <p-selectbutton
              [options]="rampTriggerOptions"
              [formControl]="ctrl('rampTrigger')"
              (onChange)="touched.emit()"
            />
          </div>

          <div class="fields-compact-row">
            <div class="field">
              <label for="field-ramp-interval">{{
                (formValue().rampTrigger === 'bars'
                  ? 'metronome_preset.ramp.interval_bars'
                  : 'metronome_preset.ramp.interval_seconds'
                ) | translate
              }}</label>
              <p-inputnumber
                id="field-ramp-interval"
                [formControl]="ctrl('rampInterval')"
                [min]="1"
                [max]="60"
                (onInput)="touched.emit()"
              />
            </div>
            <div class="field">
              <label for="field-ramp-increment">{{
                'metronome_preset.ramp.increment_bpm' | translate
              }}</label>
              <p-inputnumber
                id="field-ramp-increment"
                [formControl]="ctrl('rampIncrementBpm')"
                [min]="1"
                [max]="50"
                suffix=" bpm"
                (onInput)="touched.emit()"
              />
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class MetronomePresetFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createMetronomePresetFormControls>>
  @Input() readonly = false
  @Output() touched = new EventEmitter<void>()

  private readonly injector = inject(Injector)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly t = inject(TranslateService)

  readonly timeSignatureOptions = TIME_SIGNATURE_OPTIONS
  readonly subdivisionOptions = SUBDIVISION_OPTIONS
  readonly soundOptions = SOUND_OPTIONS
  readonly everyPulseOptions = EVERY_PULSE_OPTIONS
  readonly modeOptions = MODE_OPTIONS
  readonly rampModeOptions = RAMP_MODE_OPTIONS
  readonly rampTriggerOptions = RAMP_TRIGGER_OPTIONS
  readonly soundLegend = SOUND_LEGEND
  readonly cellIcon = cellIcon
  readonly cellKey = (cell: { sound: string; accent: boolean }) =>
    cell.sound + (cell.accent ? '!' : '')

  formValue!: ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>

  ngOnInit(): void {
    this.formValue = toSignal(
      this.form.valueChanges.pipe(
        startWith(null),
        map(() => this.form.getRawValue()),
      ),
      { injector: this.injector },
    ) as ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>

    if (this.readonly) return

    merge(
      this.ctrl('basicEveryPulse').valueChanges,
      this.ctrl('basicSubdivisionCount').valueChanges,
      this.ctrl('basicSound').valueChanges,
      this.ctrl('basicAccentFirst').valueChanges,
    )
      .pipe(startWith(null))
      .subscribe(() => this.syncBeatsFromBasic())

    this.ctrl('timeSignature')
      .valueChanges.pipe(startWith(null))
      .subscribe(() => {
        if (this.form.controls.mode.value === 'basic') {
          this.syncBeatsFromBasic()
        } else {
          this.form.controls.beats.setValue(
            resizeBar(this.form.controls.beats.value, this.form.controls.timeSignature.value),
            { emitEvent: false },
          )
        }
      })
  }

  ctrl(name: string): FormControl {
    return this.form.get(name) as FormControl
  }

  onModeChange(event: SelectButtonChangeEvent): void {
    if (event.value === 'advanced') {
      this.touched.emit()
      return
    }

    const currentBeats = this.form.controls.beats.value
    const basic = basicFromBeats(currentBeats)
    if (basic) {
      this.applyBasicControls(basic)
      this.touched.emit()
      return
    }

    this.confirmationService.confirm({
      message: this.t.instant('metronome_preset.mode_switch_confirm'),
      accept: () => {
        this.applyBasicControls(approximateBasicFromBeats(currentBeats))
        this.touched.emit()
      },
      reject: () => {
        this.ctrl('mode').setValue('advanced')
      },
    })
  }

  onCycleCell(pulseIndex: number, cellIndex: number): void {
    this.form.controls.beats.setValue(
      cycleCell(this.form.controls.beats.value, pulseIndex, cellIndex),
    )
    this.touched.emit()
  }

  onResizePulse(pulseIndex: number, newCount: number): void {
    this.form.controls.beats.setValue(
      resizePulse(this.form.controls.beats.value, pulseIndex, newCount),
    )
    this.touched.emit()
  }

  private applyBasicControls(basic: {
    everyPulse: boolean
    subdivisionCount: number
    sound: 'click' | 'beep' | 'wood' | 'cowbell'
    accentFirst: boolean
  }): void {
    this.ctrl('basicEveryPulse').setValue(basic.everyPulse)
    this.ctrl('basicSubdivisionCount').setValue(basic.subdivisionCount)
    this.ctrl('basicSound').setValue(basic.sound)
    this.ctrl('basicAccentFirst').setValue(basic.accentFirst)
  }

  private syncBeatsFromBasic(): void {
    if (this.form.controls.mode.value !== 'basic') return
    const v = this.form.getRawValue()
    const beats: MetronomeBeat[] = beatsFromBasic(
      v.timeSignature,
      v.basicEveryPulse,
      v.basicSubdivisionCount,
      v.basicSound,
      v.basicAccentFirst,
    )
    this.form.controls.beats.setValue(beats, { emitEvent: false })
  }
}
