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
import { toSignal } from '@angular/core/rxjs-interop'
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
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import { CHROMATIC_NOTES, type ChromaticNote } from '../../domain/fretboard-drill'
import {
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  TRIAD_INVERSIONS,
  type TriadInversion,
  type TriadQuality,
  type TriadStringSet,
} from '../../domain/triad-shape'
import type { TriadShapeDrill, TriadShapeDrillTimer } from '../../domain/triad-shape-drill'

export interface TriadShapeDrillFormValue {
  name: string
  roots: ChromaticNote[]
  qualities: TriadQuality[]
  stringSets: TriadStringSet[]
  inversions: TriadInversion[]
  fretFrom: number
  fretTo: number
  sequenceLength: number
  timer: TriadShapeDrillTimer
  beatsPerShape: number
}

@Component({
  selector: 'app-triad-shape-drill-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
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
      .shortcut-row {
        display: flex;
        gap: 8px;
        margin-top: 6px;
      }
      .conditional-input {
        margin-top: 10px;
      }
    `,
  ],
  template: `
    <div [formGroup]="form">
      <div class="form-field">
        <label class="form-label" for="drill-name">{{
          'library.triad_shape_drill.field.name' | translate
        }}</label>
        <input pInputText id="drill-name" formControlName="name" style="width: 100%" />
      </div>

      <div class="form-row">
        <div class="form-field">
          <label class="form-label">{{
            'library.triad_shape_drill.field.fret_from' | translate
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
            'library.triad_shape_drill.field.fret_to' | translate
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

      <div class="form-field">
        <label class="form-label">{{
          'library.triad_shape_drill.field.sequence_length' | translate
        }}</label>
        <p-inputnumber
          formControlName="sequenceLength"
          [min]="2"
          [max]="32"
          [showButtons]="true"
          buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus"
          decrementButtonIcon="pi pi-minus"
        />
      </div>

      <div class="form-field">
        <label class="form-label">{{ 'library.triad_shape_drill.field.roots' | translate }}</label>
        <div class="toggle-group">
          @for (root of allRoots; track root) {
            <span
              class="toggle-chip"
              [class.active]="selectedRoots().includes(root)"
              (click)="toggleRoot(root)"
              >{{ root }}</span
            >
          }
        </div>
        <div class="shortcut-row">
          <p-button
            size="small"
            severity="secondary"
            [outlined]="true"
            [disabled]="readOnly"
            [label]="'library.triad_shape_drill.field.all_roots' | translate"
            (onClick)="setAllRoots()"
          />
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">{{
          'library.triad_shape_drill.field.qualities' | translate
        }}</label>
        <div class="toggle-group">
          @for (quality of allQualities; track quality) {
            <span
              class="toggle-chip"
              [class.active]="selectedQualities().includes(quality)"
              (click)="toggleQuality(quality)"
            >
              {{ 'library.triad_shape.quality.' + quality | translate }}
            </span>
          }
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">{{
          'library.triad_shape_drill.field.string_sets' | translate
        }}</label>
        <div class="toggle-group">
          @for (stringSet of allStringSets; track stringSet) {
            <span
              class="toggle-chip"
              [class.active]="selectedStringSets().includes(stringSet)"
              (click)="toggleStringSet(stringSet)"
            >
              {{ 'library.triad_shape.string_set.' + stringSet | translate }}
            </span>
          }
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">{{
          'library.triad_shape_drill.field.inversions' | translate
        }}</label>
        <div class="toggle-group">
          @for (inversion of allInversions; track inversion) {
            <span
              class="toggle-chip"
              [class.active]="selectedInversions().includes(inversion)"
              (click)="toggleInversion(inversion)"
            >
              {{ 'library.triad_shape.inversion.' + inversion | translate }}
            </span>
          }
        </div>
      </div>

      <div class="form-field">
        <label class="form-label">{{
          'library.triad_shape_drill.field.timer_mode' | translate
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
              'library.triad_shape_drill.field.countdown_seconds' | translate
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
        @if (timerMode() === 'metronome') {
          <div class="form-field conditional-input">
            <label class="form-label">{{
              'library.triad_shape_drill.field.beats_per_shape' | translate
            }}</label>
            <p-inputnumber
              formControlName="beatsPerShape"
              [min]="1"
              [max]="16"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
            />
          </div>
        }
      </div>
    </div>
  `,
})
export class TriadShapeDrillFormComponent implements OnInit, OnChanges {
  @Input() drill: TriadShapeDrill | null = null
  @Input() readOnly = false
  @Output() formChange = new EventEmitter<TriadShapeDrillFormValue | null>()

  readonly allRoots = CHROMATIC_NOTES as unknown as ChromaticNote[]
  readonly allQualities = TRIAD_QUALITIES
  readonly allStringSets = TRIAD_STRING_SETS
  readonly allInversions = TRIAD_INVERSIONS

  readonly selectedRoots = signal<ChromaticNote[]>([...CHROMATIC_NOTES] as ChromaticNote[])
  readonly selectedQualities = signal<TriadQuality[]>([...TRIAD_QUALITIES])
  readonly selectedStringSets = signal<TriadStringSet[]>([...TRIAD_STRING_SETS])
  readonly selectedInversions = signal<TriadInversion[]>([...TRIAD_INVERSIONS])
  readonly timerMode = signal<'free' | 'countdown' | 'metronome'>('free')

  readonly timerModeOptions = [
    { label: 'Libre', value: 'free' },
    { label: 'Cuenta atrás', value: 'countdown' },
    { label: 'Metrónomo', value: 'metronome' },
  ]

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fretFrom: new FormControl(0, { nonNullable: true }),
    fretTo: new FormControl(12, { nonNullable: true }),
    sequenceLength: new FormControl(8, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(2)],
    }),
    timerSeconds: new FormControl(60, { nonNullable: true }),
    beatsPerShape: new FormControl(4, { nonNullable: true }),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly isValid = computed(() => {
    const v = this.formValue()
    return (
      !!v.name?.trim() &&
      this.selectedRoots().length > 0 &&
      this.selectedQualities().length > 0 &&
      this.selectedStringSets().length > 0 &&
      this.selectedInversions().length > 0 &&
      (v.fretTo ?? 0) > (v.fretFrom ?? 0) &&
      (v.sequenceLength ?? 0) >= 2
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

  toggleRoot(root: ChromaticNote): void {
    if (this.readOnly) return
    this.selectedRoots.update((arr) =>
      arr.includes(root) ? arr.filter((r) => r !== root) : [...arr, root],
    )
    this.emitChange()
  }

  toggleQuality(quality: TriadQuality): void {
    if (this.readOnly) return
    this.selectedQualities.update((arr) =>
      arr.includes(quality) ? arr.filter((q) => q !== quality) : [...arr, quality],
    )
    this.emitChange()
  }

  toggleStringSet(stringSet: TriadStringSet): void {
    if (this.readOnly) return
    this.selectedStringSets.update((arr) =>
      arr.includes(stringSet) ? arr.filter((s) => s !== stringSet) : [...arr, stringSet],
    )
    this.emitChange()
  }

  toggleInversion(inversion: TriadInversion): void {
    if (this.readOnly) return
    this.selectedInversions.update((arr) =>
      arr.includes(inversion) ? arr.filter((i) => i !== inversion) : [...arr, inversion],
    )
    this.emitChange()
  }

  setAllRoots(): void {
    if (this.readOnly) return
    this.selectedRoots.set([...CHROMATIC_NOTES] as ChromaticNote[])
    this.emitChange()
  }

  setTimerMode(mode: 'free' | 'countdown' | 'metronome'): void {
    if (this.readOnly) return
    this.timerMode.set(mode)
    this.emitChange()
  }

  getValue(): TriadShapeDrillFormValue | null {
    if (!this.isValid()) return null
    const f = this.form.value
    return {
      name: f.name ?? '',
      roots: this.selectedRoots(),
      qualities: this.selectedQualities(),
      stringSets: this.selectedStringSets(),
      inversions: this.selectedInversions(),
      fretFrom: f.fretFrom ?? 0,
      fretTo: f.fretTo ?? 12,
      sequenceLength: f.sequenceLength ?? 8,
      timer: this.buildTimer(),
      beatsPerShape: f.beatsPerShape ?? 4,
    }
  }

  private buildTimer(): TriadShapeDrillTimer {
    const mode = this.timerMode()
    if (mode === 'countdown')
      return { mode: 'countdown', seconds: this.form.controls.timerSeconds.value }
    if (mode === 'metronome') return { mode: 'metronome' }
    return { mode: 'free' }
  }

  private populateFrom(drill: TriadShapeDrill): void {
    this.form.controls.name.setValue(drill.name)
    this.form.controls.fretFrom.setValue(drill.fretFrom)
    this.form.controls.fretTo.setValue(drill.fretTo)
    this.form.controls.sequenceLength.setValue(drill.sequenceLength)
    this.form.controls.beatsPerShape.setValue(drill.beatsPerShape)
    this.selectedRoots.set(drill.roots)
    this.selectedQualities.set(drill.qualities)
    this.selectedStringSets.set(drill.stringSets)
    this.selectedInversions.set(drill.inversions)
    if (drill.timer.mode === 'countdown') {
      this.timerMode.set('countdown')
      this.form.controls.timerSeconds.setValue(drill.timer.seconds)
    } else if (drill.timer.mode === 'metronome') {
      this.timerMode.set('metronome')
    } else {
      this.timerMode.set('free')
    }
  }

  private emitChange(): void {
    this.formChange.emit(this.getValue())
  }
}
