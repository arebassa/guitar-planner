import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  inject,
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
import { toSignal } from '@angular/core/rxjs-interop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { CHROMATIC_NOTES, NATURAL_NOTES, type ChromaticNote } from '../../domain/fretboard-drill'
import type { SweepDrill, SweepTimer } from '../../domain/sweep-drill'
import {
  ValidationSummaryComponent,
  type ValidationItem,
} from '../shared/validation-summary.component'

export interface SweepDrillFormValue {
  name: string
  allowedNotes: ChromaticNote[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: SweepTimer
  noteCount: number | null
}

@Component({
  selector: 'app-sweep-drill-form',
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
    Tooltip,
    ValidationSummaryComponent,
  ],
  styles: [
    `
      .sweep-drill-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 24px;
      }
      .form-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .form-label {
        font-size: var(--text-sm);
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
        font-size: var(--text-sm);
        font-weight: 500;
        transition:
          background 0.15s,
          color 0.15s,
          border-color 0.15s;
        user-select: none;
      }
      .toggle-chip:hover {
        background: var(--surface-hover);
      }
      .toggle-chip.active {
        background: var(--primary-color);
        color: var(--primary-color-text);
        border-color: var(--primary-color);
      }
      .string-chip {
        width: 36px;
        height: 36px;
        padding: 0;
      }
      .string-labels {
        display: flex;
        gap: 6px;
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        padding-bottom: 2px;
      }
      .string-labels span {
        width: 36px;
        text-align: center;
      }
      .shortcut-row {
        display: flex;
        gap: 8px;
        margin-top: 4px;
      }
      .conditional-input {
        margin-top: 10px;
      }
      .inline-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .error-text {
        color: var(--danger-color);
        font-size: var(--text-sm);
        margin-top: 2px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 8px;
        padding-top: 16px;
        border-top: 1px solid var(--surface-border);
      }
      @media (max-width: 767px) {
        .sweep-drill-form {
          padding: 16px;
        }
        .form-row {
          flex-direction: column;
        }
        .form-actions {
          flex-direction: column-reverse;
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <div class="sweep-drill-form" [formGroup]="form">
      <!-- Section 1: Name -->
      <div class="form-field">
        <label class="form-label" for="drill-name">{{
          'library.sweep_drill.field.name' | translate
        }}</label>
        <input
          pInputText
          id="drill-name"
          formControlName="name"
          style="width:100%"
          [placeholder]="'library.sweep_drill.field.name_placeholder' | translate"
          (blur)="isTouched.set(true)"
        />
      </div>

      <!-- Section 2: Allowed notes -->
      <div class="form-field">
        <label class="form-label">{{
          'library.sweep_drill.field.allowed_notes' | translate
        }}</label>
        <div class="toggle-group">
          @for (note of allNotes; track note) {
            <span
              class="toggle-chip"
              [class.active]="selectedNotes().includes(note)"
              (click)="toggleNote(note)"
              >{{ note }}</span
            >
          }
        </div>
        <div class="shortcut-row">
          <p-button
            size="small"
            severity="secondary"
            [outlined]="true"
            [label]="'library.sweep_drill.field.natural_only' | translate"
            [disabled]="readOnly"
            (onClick)="setNaturalNotes()"
          />
          <p-button
            size="small"
            severity="secondary"
            [outlined]="true"
            [label]="'library.sweep_drill.field.all_notes' | translate"
            [disabled]="readOnly"
            (onClick)="setAllNotes()"
          />
        </div>
        @if (noNotesSelected() && isTouched()) {
          <span class="error-text">{{ 'validation.sweep_drill.notes_required' | translate }}</span>
        }
      </div>

      <!-- Section 3: Strings -->
      <div class="form-field">
        <label class="form-label">{{ 'library.sweep_drill.field.strings' | translate }}</label>
        <div class="string-labels">
          @for (s of stringOptions; track s) {
            <span>{{ stringNames[s] }}</span>
          }
        </div>
        <div class="toggle-group">
          @for (s of stringOptions; track s) {
            <span
              class="toggle-chip string-chip"
              [class.active]="selectedStrings().includes(s)"
              (click)="toggleString(s)"
              >{{ s }}</span
            >
          }
        </div>
        @if (noStringsSelected() && isTouched()) {
          <span class="error-text">{{
            'validation.sweep_drill.strings_required' | translate
          }}</span>
        }
      </div>

      <!-- Section 4: Fret range -->
      <div class="form-row">
        <div class="form-field">
          <label class="form-label" for="drill-fret-from">{{
            'library.sweep_drill.field.fret_from' | translate
          }}</label>
          <p-inputnumber
            inputId="drill-fret-from"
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
          <label class="form-label" for="drill-fret-to">{{
            'library.sweep_drill.field.fret_to' | translate
          }}</label>
          <p-inputnumber
            inputId="drill-fret-to"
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
      @if (fretRangeInvalid() && isTouched()) {
        <span class="error-text">{{
          'validation.sweep_drill.fret_range_invalid' | translate
        }}</span>
      }

      <!-- Section 5: Timer -->
      <div class="form-field">
        <label class="form-label">{{ 'library.sweep_drill.field.timer_mode' | translate }}</label>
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
            <label class="form-label" for="drill-timer-seconds">{{
              'library.sweep_drill.field.countdown_seconds' | translate
            }}</label>
            <p-inputnumber
              inputId="drill-timer-seconds"
              formControlName="timerSeconds"
              [min]="1"
              [max]="300"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
              suffix=" s"
            />
          </div>
        }
      </div>

      <!-- Section 6: Note count -->
      <div class="form-field">
        <label class="form-label">{{ 'library.sweep_drill.field.note_count' | translate }}</label>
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
          <label for="infinite-toggle" style="font-size:0.875rem;cursor:pointer">{{
            'library.sweep_drill.field.infinite' | translate
          }}</label>
        </div>
      </div>

      <!-- Validation + actions -->
      <app-validation-summary
        [items]="pendingValidations()"
        [visible]="isTouched() && pendingValidations().length > 0"
      />

      @if (!readOnly) {
        <div class="form-actions">
          <p-button
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="cancelled.emit()"
          />
          <span [pTooltip]="firstValidationKey() | translate" tooltipPosition="top">
            <p-button
              [label]="'action.save' | translate"
              [loading]="saving"
              [disabled]="
                form.invalid || noNotesSelected() || noStringsSelected() || fretRangeInvalid()
              "
              (onClick)="onSave()"
            />
          </span>
        </div>
      }
    </div>
  `,
})
export class SweepDrillFormComponent implements OnInit {
  @Input() initialValue: SweepDrill | null = null
  @Input() saving = false
  @Input() readOnly = false
  @Output() formSaved = new EventEmitter<SweepDrillFormValue>()
  @Output() cancelled = new EventEmitter<void>()

  private readonly t = inject(TranslateService)

  readonly allNotes = CHROMATIC_NOTES as unknown as ChromaticNote[]
  readonly naturalNotes = NATURAL_NOTES
  readonly stringOptions = [1, 2, 3, 4, 5, 6]
  readonly stringNames: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
  readonly timerModeOptions = [
    { value: 'countdown', label: this.t.instant('library.sweep_drill.field.timer_countdown') },
    { value: 'free', label: this.t.instant('library.sweep_drill.field.timer_free') },
  ]

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(1)],
    }),
    fretFrom: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0), Validators.max(21)],
    }),
    fretTo: new FormControl(12, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(22)],
    }),
    noteCount: new FormControl<number | null>(10),
    timerSeconds: new FormControl(10, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)],
    }),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly selectedNotes = signal<ChromaticNote[]>([...CHROMATIC_NOTES] as ChromaticNote[])
  readonly selectedStrings = signal<number[]>([1, 2, 3, 4, 5, 6])
  readonly timerMode = signal<'countdown' | 'free'>('countdown')
  readonly infinite = signal(false)
  readonly isTouched = signal(false)

  readonly fretRangeInvalid = computed(() => {
    const v = this.formValue()
    return (v.fretTo ?? 0) <= (v.fretFrom ?? 0)
  })
  readonly noNotesSelected = computed(() => this.selectedNotes().length === 0)
  readonly noStringsSelected = computed(() => this.selectedStrings().length === 0)

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    this.formValue()
    const items: ValidationItem[] = []
    if (this.form.controls.name.invalid) {
      items.push({ key: 'validation.sweep_drill.name_required', fieldId: 'drill-name' })
    }
    if (this.noNotesSelected()) {
      items.push({ key: 'validation.sweep_drill.notes_required' })
    }
    if (this.noStringsSelected()) {
      items.push({ key: 'validation.sweep_drill.strings_required' })
    }
    if (this.fretRangeInvalid()) {
      items.push({ key: 'validation.sweep_drill.fret_range_invalid', fieldId: 'drill-fret-to' })
    }
    return items
  })

  readonly firstValidationKey = computed(() => {
    const items = this.pendingValidations()
    return items.length > 0 ? items[0].key : ''
  })

  ngOnInit(): void {
    const v = this.initialValue
    if (v) {
      this.form.patchValue({
        name: v.name,
        fretFrom: v.fretFrom,
        fretTo: v.fretTo,
        noteCount: v.noteCount,
      })
      this.selectedNotes.set([...v.allowedNotes])
      this.selectedStrings.set([...v.strings])
      this.timerMode.set(v.timer.mode)
      this.infinite.set(v.noteCount === null)
      if (v.timer.mode === 'countdown') {
        this.form.controls.timerSeconds.setValue(v.timer.seconds)
      }
      this.applyTimerValidators(v.timer.mode)
      this.applyNoteCountValidators(v.noteCount === null)
    }
    if (this.readOnly) this.form.disable({ emitEvent: false })
  }

  toggleNote(note: ChromaticNote): void {
    if (this.readOnly) return
    this.selectedNotes.update((arr) =>
      arr.includes(note) ? (arr.length > 1 ? arr.filter((n) => n !== note) : arr) : [...arr, note],
    )
    this.isTouched.set(true)
  }

  toggleString(s: number): void {
    if (this.readOnly) return
    this.selectedStrings.update((arr) =>
      arr.includes(s)
        ? arr.length > 1
          ? arr.filter((x) => x !== s)
          : arr
        : [...arr, s].sort((a, b) => a - b),
    )
    this.isTouched.set(true)
  }

  setNaturalNotes(): void {
    if (this.readOnly) return
    this.selectedNotes.set([...NATURAL_NOTES])
    this.isTouched.set(true)
  }

  setAllNotes(): void {
    if (this.readOnly) return
    this.selectedNotes.set([...CHROMATIC_NOTES] as ChromaticNote[])
    this.isTouched.set(true)
  }

  setTimerMode(mode: 'countdown' | 'free'): void {
    if (this.readOnly) return
    this.timerMode.set(mode)
    this.applyTimerValidators(mode)
  }

  setInfinite(checked: boolean): void {
    if (this.readOnly) return
    this.infinite.set(checked)
    if (checked) {
      this.form.controls.noteCount.setValue(null)
    } else {
      this.form.controls.noteCount.setValue(10)
    }
    this.applyNoteCountValidators(checked)
  }

  onSave(): void {
    if (this.readOnly) return
    this.isTouched.set(true)
    if (
      this.form.invalid ||
      this.noNotesSelected() ||
      this.noStringsSelected() ||
      this.fretRangeInvalid()
    ) {
      return
    }
    const value: SweepDrillFormValue = {
      name: (this.form.controls.name.value ?? '').trim(),
      allowedNotes: this.selectedNotes(),
      strings: this.selectedStrings(),
      fretFrom: this.form.controls.fretFrom.value,
      fretTo: this.form.controls.fretTo.value,
      timer:
        this.timerMode() === 'countdown'
          ? { mode: 'countdown', seconds: this.form.controls.timerSeconds.value }
          : { mode: 'free' },
      noteCount: this.infinite() ? null : this.form.controls.noteCount.value,
    }
    this.formSaved.emit(value)
  }

  private applyTimerValidators(mode: 'countdown' | 'free'): void {
    const ctrl = this.form.controls.timerSeconds
    if (mode === 'free') {
      ctrl.clearValidators()
    } else {
      ctrl.setValidators([Validators.required, Validators.min(1)])
    }
    ctrl.updateValueAndValidity()
  }

  private applyNoteCountValidators(infinite: boolean): void {
    const ctrl = this.form.controls.noteCount
    if (infinite) {
      ctrl.clearValidators()
    } else {
      ctrl.setValidators([Validators.required, Validators.min(1)])
    }
    ctrl.updateValueAndValidity()
  }
}
