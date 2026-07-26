import { Component, EventEmitter, Injector, Input, OnInit, Output, inject } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormControl, ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { SelectButton } from 'primeng/selectbutton'
import { ToggleButton } from 'primeng/togglebutton'
import { map, merge, startWith } from 'rxjs'
import {
  TIME_SIGNATURE_OPTIONS,
  SUBDIVISION_OPTIONS,
  SOUND_OPTIONS,
  EVERY_PULSE_OPTIONS,
  beatsFromBasic,
  createMetronomePresetFormControls,
} from './metronome-preset-form.utils'

@Component({
  selector: 'app-metronome-preset-form',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe, FloatLabel, InputText, SelectButton, ToggleButton],
  styles: [
    `
      .metronome-preset-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .basic-editor {
        display: flex;
        flex-direction: column;
        gap: 16px;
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
    `,
  ],
  template: `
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
    </div>
  `,
})
export class MetronomePresetFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createMetronomePresetFormControls>>
  @Input() readonly = false
  @Output() touched = new EventEmitter<void>()

  private readonly injector = inject(Injector)

  readonly timeSignatureOptions = TIME_SIGNATURE_OPTIONS
  readonly subdivisionOptions = SUBDIVISION_OPTIONS
  readonly soundOptions = SOUND_OPTIONS
  readonly everyPulseOptions = EVERY_PULSE_OPTIONS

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
      this.ctrl('timeSignature').valueChanges,
    )
      .pipe(startWith(null))
      .subscribe(() => this.syncBeatsFromBasic())
  }

  ctrl(name: string): FormControl {
    return this.form.get(name) as FormControl
  }

  private syncBeatsFromBasic(): void {
    if (this.form.controls.mode.value !== 'basic') return
    const v = this.form.getRawValue()
    const beats = beatsFromBasic(
      v.timeSignature,
      v.basicEveryPulse,
      v.basicSubdivisionCount,
      v.basicSound,
      v.basicAccentFirst,
    )
    this.form.controls.beats.setValue(beats, { emitEvent: false })
  }
}
