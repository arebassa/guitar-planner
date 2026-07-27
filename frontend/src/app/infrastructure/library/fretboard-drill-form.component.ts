import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  signal,
  computed,
} from '@angular/core'
import {
  ReactiveFormsModule,
  FormsModule,
  FormGroup,
  FormControl,
  Validators,
} from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import {
  CHROMATIC_NOTES,
  NATURAL_NOTES,
  ENHARMONIC_LABEL,
  type ChromaticNote,
  type FretboardTimer,
  type FretboardAnswerMode,
  type FretboardOnWrongAnswer,
} from '../../domain/fretboard-drill'
import type { FretboardDrill } from '../../domain/fretboard-drill'
import type { CreateFretboardDrillInput } from '../../application/fretboard-drill.service'

export interface FretboardDrillFormValue {
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: ChromaticNote[]
  noteCount: number | null
  timer: FretboardTimer
  answerMode: FretboardAnswerMode
  onWrongAnswer: FretboardOnWrongAnswer
}

@Component({
  selector: 'app-fretboard-drill-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    ToggleSwitch,
    SelectButton,
    Button,
  ],
  styles: [
    `
      .form-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-bottom: 16px;
      }
      .form-label {
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .form-row {
        display: flex;
        gap: 16px;
        align-items: flex-start;
      }
      .form-row .form-field {
        flex: 1;
      }
      .toggle-group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .toggle-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 4px 12px;
        border-radius: 4px;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        background: var(--surface-card);
        color: var(--text-color);
        font-size: 0.875rem;
        font-weight: 500;
        transition:
          background 0.15s,
          color 0.15s,
          border-color 0.15s;
        user-select: none;
      }
      .toggle-chip.active {
        background: var(--primary-color);
        color: var(--primary-color-text);
        border-color: var(--primary-color);
      }
      .string-label {
        width: 36px;
        height: 36px;
      }
      .string-labels {
        display: flex;
        gap: 6px;
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        padding-bottom: 2px;
      }
      .shortcut-row {
        display: flex;
        gap: 8px;
        margin-top: 6px;
      }
      .conditional-input {
        margin-top: 10px;
      }
      .inline-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    `,
  ],
  template: `
    <div [formGroup]="form">
      <!-- Name -->
      <div class="form-field">
        <label class="form-label" for="drill-name">{{
          'library.fretboard_drill.field.name' | translate
        }}</label>
        <input pInputText id="drill-name" formControlName="name" style="width:100%" />
      </div>

      <!-- Fret window -->
      <div class="form-row">
        <div class="form-field">
          <label class="form-label">{{
            'library.fretboard_drill.field.fret_from' | translate
          }}</label>
          <p-inputnumber
            formControlName="fretFrom"
            [min]="0"
            [max]="21"
            [showButtons]="true"
            buttonLayout="horizontal"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
          />
        </div>
        <div class="form-field">
          <label class="form-label">{{
            'library.fretboard_drill.field.fret_to' | translate
          }}</label>
          <p-inputnumber
            formControlName="fretTo"
            [min]="1"
            [max]="22"
            [showButtons]="true"
            buttonLayout="horizontal"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
          />
        </div>
      </div>

      <!-- Strings -->
      <div class="form-field">
        <label class="form-label">{{ 'library.fretboard_drill.field.strings' | translate }}</label>
        <div class="string-labels">
          <span>e</span><span>B</span><span>G</span><span>D</span><span>A</span><span>E</span>
        </div>
        <div class="toggle-group">
          @for (s of stringOptions; track s) {
            <span
              class="toggle-chip string-label"
              [class.active]="selectedStrings().includes(s)"
              (click)="toggleString(s)"
              >{{ s }}</span
            >
          }
        </div>
      </div>

      <!-- Allowed notes -->
      <div class="form-field">
        <label class="form-label">{{
          'library.fretboard_drill.field.allowed_notes' | translate
        }}</label>
        <div class="toggle-group">
          @for (note of allNotes; track note) {
            <span
              class="toggle-chip"
              [class.active]="selectedNotes().includes(note)"
              (click)="toggleNote(note)"
            >
              {{ noteLabel(note) }}
            </span>
          }
        </div>
        <div class="shortcut-row">
          <p-button
            size="small"
            severity="secondary"
            [outlined]="true"
            [label]="'library.fretboard_drill.field.natural_only' | translate"
            [disabled]="readOnly"
            (onClick)="setNaturalNotes()"
          />
          <p-button
            size="small"
            severity="secondary"
            [outlined]="true"
            [label]="'library.fretboard_drill.field.all_notes' | translate"
            [disabled]="readOnly"
            (onClick)="setAllNotes()"
          />
        </div>
      </div>

      <!-- Note count -->
      <div class="form-field">
        <label class="form-label">{{
          'library.fretboard_drill.field.note_count' | translate
        }}</label>
        <div class="inline-row">
          <p-inputnumber
            formControlName="noteCount"
            [min]="1"
            [showButtons]="true"
            buttonLayout="horizontal"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
            [disabled]="infinite() || readOnly"
          />
          <p-toggleswitch
            [ngModel]="infinite()"
            [ngModelOptions]="{ standalone: true }"
            [disabled]="readOnly"
            (onChange)="setInfinite($event.checked)"
            inputId="infinite-toggle"
          />
          <label for="infinite-toggle" style="font-size:0.875rem;cursor:pointer">
            {{ 'library.fretboard_drill.field.infinite' | translate }}
          </label>
        </div>
      </div>

      <!-- Timer mode -->
      <div class="form-field">
        <label class="form-label">{{
          'library.fretboard_drill.field.timer_mode' | translate
        }}</label>
        <p-selectbutton
          [options]="timerModeOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="timerMode()"
          [ngModelOptions]="{ standalone: true }"
          [disabled]="readOnly"
          (onChange)="setTimerMode($event.value)"
        />
        @if (timerMode() === 'countdown') {
          <div class="form-field conditional-input">
            <label class="form-label">{{
              'library.fretboard_drill.field.countdown_seconds' | translate
            }}</label>
            <p-inputnumber
              formControlName="timerSeconds"
              [min]="5"
              [max]="3600"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
            />
          </div>
        }
        @if (timerMode() === 'beat_pulse') {
          <div class="form-field conditional-input">
            <label class="form-label">{{
              'library.fretboard_drill.field.beat_pulse_bpm' | translate
            }}</label>
            <p-inputnumber
              formControlName="timerBpm"
              [min]="20"
              [max]="400"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
            />
          </div>
        }
      </div>

      <!-- Answer mode -->
      <div class="form-field">
        <label class="form-label">{{
          'library.fretboard_drill.field.answer_mode' | translate
        }}</label>
        <p-selectbutton
          [options]="answerModeOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="answerMode()"
          [ngModelOptions]="{ standalone: true }"
          [disabled]="readOnly"
          (onChange)="setAnswerMode($event.value)"
        />
        @if (answerMode() === 'multiple_choice') {
          <div class="form-field conditional-input">
            <label class="form-label">{{
              'library.fretboard_drill.field.choice_count' | translate
            }}</label>
            <p-inputnumber
              formControlName="choiceCount"
              [min]="2"
              [max]="12"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
            />
          </div>
        }
      </div>

      <!-- On wrong answer -->
      <div class="form-field">
        <label class="form-label">{{
          'library.fretboard_drill.field.on_wrong_answer' | translate
        }}</label>
        <p-selectbutton
          [options]="onWrongAnswerOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="form.value.onWrongAnswer"
          [ngModelOptions]="{ standalone: true }"
          [disabled]="readOnly"
          (onChange)="form.controls.onWrongAnswer.setValue($event.value)"
        />
      </div>
    </div>
  `,
})
export class FretboardDrillFormComponent implements OnInit, OnChanges {
  @Input() drill: FretboardDrill | null = null
  @Input() readOnly = false
  @Output() formChange = new EventEmitter<FretboardDrillFormValue | null>()

  readonly allNotes = CHROMATIC_NOTES as unknown as ChromaticNote[]
  readonly stringOptions = [1, 2, 3, 4, 5, 6]

  readonly selectedStrings = signal<number[]>([1, 2, 3, 4, 5, 6])
  readonly selectedNotes = signal<ChromaticNote[]>([...CHROMATIC_NOTES] as ChromaticNote[])
  readonly infinite = signal(false)
  readonly timerMode = signal<'free' | 'countdown' | 'beat_pulse'>('free')
  readonly answerMode = signal<'pool_only' | 'all_chromatic' | 'multiple_choice'>('pool_only')

  readonly timerModeOptions = [
    { label: 'Libre', value: 'free' },
    { label: 'Cuenta atrás', value: 'countdown' },
    { label: 'Pulso automático', value: 'beat_pulse' },
  ]

  readonly answerModeOptions = [
    { label: 'Solo las del ejercicio', value: 'pool_only' },
    { label: 'Las 12 notas', value: 'all_chromatic' },
    { label: 'Opción múltiple', value: 'multiple_choice' },
  ]

  readonly onWrongAnswerOptions = [
    { label: 'Avance automático', value: 'auto_advance' },
    { label: 'Avance manual', value: 'manual_advance' },
    { label: 'Bloquear', value: 'block_until_correct' },
  ]

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fretFrom: new FormControl(0, { nonNullable: true }),
    fretTo: new FormControl(12, { nonNullable: true }),
    noteCount: new FormControl<number | null>(null),
    timerSeconds: new FormControl(60, { nonNullable: true }),
    timerBpm: new FormControl(80, { nonNullable: true }),
    choiceCount: new FormControl(4, { nonNullable: true }),
    onWrongAnswer: new FormControl<FretboardOnWrongAnswer>('auto_advance', { nonNullable: true }),
  })

  readonly isValid = computed(() => {
    return (
      !!this.form.controls.name.value?.trim() &&
      this.selectedStrings().length > 0 &&
      this.selectedNotes().length > 0 &&
      this.form.controls.fretTo.value > this.form.controls.fretFrom.value
    )
  })

  ngOnInit(): void {
    if (this.drill) this.populateFrom(this.drill)
    if (this.readOnly) this.form.disable({ emitEvent: false })
    this.form.valueChanges.subscribe(() => this.emitChange())
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['drill'] && this.drill) {
      this.populateFrom(this.drill)
      if (this.readOnly) this.form.disable({ emitEvent: false })
    }
  }

  noteLabel(note: ChromaticNote): string {
    return ENHARMONIC_LABEL[note] ?? note
  }

  toggleString(s: number): void {
    if (this.readOnly) return
    this.selectedStrings.update((arr) =>
      arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s].sort((a, b) => a - b),
    )
    this.emitChange()
  }

  toggleNote(note: ChromaticNote): void {
    if (this.readOnly) return
    this.selectedNotes.update((arr) =>
      arr.includes(note) ? arr.filter((n) => n !== note) : [...arr, note],
    )
    this.emitChange()
  }

  setNaturalNotes(): void {
    if (this.readOnly) return
    this.selectedNotes.set([...NATURAL_NOTES])
    this.emitChange()
  }

  setAllNotes(): void {
    if (this.readOnly) return
    this.selectedNotes.set([...CHROMATIC_NOTES] as ChromaticNote[])
    this.emitChange()
  }

  setInfinite(val: boolean): void {
    if (this.readOnly) return
    this.infinite.set(val)
    if (val) {
      this.form.controls.noteCount.setValue(null)
    }
    this.emitChange()
  }

  setTimerMode(mode: 'free' | 'countdown' | 'beat_pulse'): void {
    if (this.readOnly) return
    this.timerMode.set(mode)
    this.emitChange()
  }

  setAnswerMode(mode: 'pool_only' | 'all_chromatic' | 'multiple_choice'): void {
    if (this.readOnly) return
    this.answerMode.set(mode)
    this.emitChange()
  }

  getValue(): FretboardDrillFormValue | null {
    if (!this.isValid()) return null
    const f = this.form.value
    const timer = this.buildTimer()
    const answerMode = this.buildAnswerMode()
    return {
      name: f.name ?? '',
      fretFrom: f.fretFrom ?? 0,
      fretTo: f.fretTo ?? 12,
      strings: this.selectedStrings(),
      allowedNotes: this.selectedNotes(),
      noteCount: this.infinite() ? null : (f.noteCount ?? null),
      timer,
      answerMode,
      onWrongAnswer: f.onWrongAnswer ?? 'auto_advance',
    }
  }

  private buildTimer(): FretboardTimer {
    const mode = this.timerMode()
    if (mode === 'countdown')
      return { mode: 'countdown', seconds: this.form.controls.timerSeconds.value }
    if (mode === 'beat_pulse') return { mode: 'beat_pulse', bpm: this.form.controls.timerBpm.value }
    return { mode: 'free' }
  }

  private buildAnswerMode(): FretboardAnswerMode {
    const mode = this.answerMode()
    if (mode === 'multiple_choice')
      return { mode: 'multiple_choice', choiceCount: this.form.controls.choiceCount.value }
    if (mode === 'all_chromatic') return { mode: 'all_chromatic' }
    return { mode: 'pool_only' }
  }

  private populateFrom(drill: FretboardDrill): void {
    this.form.controls.name.setValue(drill.name)
    this.form.controls.fretFrom.setValue(drill.fretFrom)
    this.form.controls.fretTo.setValue(drill.fretTo)
    this.selectedStrings.set(drill.strings)
    this.selectedNotes.set(drill.allowedNotes)
    this.infinite.set(drill.noteCount === null)
    this.form.controls.noteCount.setValue(drill.noteCount)
    if (drill.timer.mode === 'countdown') {
      this.timerMode.set('countdown')
      this.form.controls.timerSeconds.setValue(drill.timer.seconds)
    } else if (drill.timer.mode === 'beat_pulse') {
      this.timerMode.set('beat_pulse')
      this.form.controls.timerBpm.setValue(drill.timer.bpm)
    } else {
      this.timerMode.set('free')
    }
    if (drill.answerMode.mode === 'multiple_choice') {
      this.answerMode.set('multiple_choice')
      this.form.controls.choiceCount.setValue(drill.answerMode.choiceCount)
    } else if (drill.answerMode.mode === 'all_chromatic') {
      this.answerMode.set('all_chromatic')
    } else {
      this.answerMode.set('pool_only')
    }
    this.form.controls.onWrongAnswer.setValue(drill.onWrongAnswer)
  }

  private emitChange(): void {
    this.formChange.emit(this.getValue())
  }
}
