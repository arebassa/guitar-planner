import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core'
import {
  FormGroup,
  FormControl,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import { Skeleton } from 'primeng/skeleton'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import { ScaleService } from '../../application/scale.service'
import { deriveScaleDegrees, type Scale, type DegreeInfo } from '../../domain/scale'
import {
  TRIAD_STRING_SETS,
  type TriadInversion,
  type TriadStringSet,
} from '../../domain/triad-shape'
import type {
  TriadDrill,
  TriadDrillAdvanceMode,
  TriadDrillInversionMode,
} from '../../domain/triad-drill'

export interface TriadDrillFormValue {
  name: string
  scaleId: string
  selectedDegrees: number[]
  stringSets: TriadStringSet[]
  inversionMode: TriadDrillInversionMode
  inversion: TriadInversion | null
  fretFrom: number
  fretTo: number
  sequenceLength: number
  advanceMode: TriadDrillAdvanceMode
  beatsPerChord: number
}

@Component({
  selector: 'app-triad-drill-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    SelectButton,
    Button,
    Skeleton,
    Tooltip,
    ValidationSummaryComponent,
  ],
  styles: [
    `
      .triad-drill-form {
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
        gap: 8px;
      }
      .toggle-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 6px 14px;
        border-radius: 4px;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        background: var(--surface-card);
        color: var(--text-color);
        font-size: var(--text-sm);
        font-weight: 600;
        letter-spacing: 0.02em;
        transition:
          background 0.15s,
          color 0.15s,
          border-color 0.15s;
        user-select: none;
        min-width: 48px;
        text-align: center;
      }
      .toggle-chip:hover {
        background: var(--surface-hover);
      }
      .toggle-chip.active {
        background: var(--primary-color);
        color: var(--primary-color-text);
        border-color: var(--primary-color);
      }
      .toggle-chip.minor:not(.active) {
        color: var(--text-color-secondary);
      }
      .toggle-chip.diminished:not(.active) {
        color: var(--text-color-secondary);
        font-style: italic;
      }
      .shortcut-row {
        display: flex;
        gap: 8px;
        margin-top: 4px;
        flex-wrap: wrap;
      }
      .conditional-input {
        margin-top: 10px;
      }
      .help-text {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
        font-style: italic;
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
        .triad-drill-form {
          padding: 16px;
        }
        .form-actions {
          flex-direction: column-reverse;
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <div class="triad-drill-form" [formGroup]="form">
      <!-- Nombre -->
      <div class="form-field">
        <label class="form-label" for="drill-name">{{
          'library.triad_drill.field.name' | translate
        }}</label>
        <input
          pInputText
          id="drill-name"
          formControlName="name"
          style="width:100%"
          [placeholder]="'library.triad_drill.field.name_placeholder' | translate"
          (blur)="isTouched.set(true)"
        />
      </div>

      <!-- Escala -->
      <div class="form-field">
        <label class="form-label" for="drill-scale">{{
          'library.triad_drill.field.scale' | translate
        }}</label>
        @if (scalesLoading()) {
          <p-skeleton height="40px" />
        } @else {
          <p-select
            id="drill-scale"
            [options]="availableScales()"
            [ngModel]="selectedScaleId()"
            [ngModelOptions]="{ standalone: true }"
            optionLabel="name"
            optionValue="id"
            [filter]="true"
            filterBy="name"
            [placeholder]="'library.triad_drill.field.scale_placeholder' | translate"
            [showClear]="true"
            [disabled]="readOnly"
            styleClass="w-full"
            (onChange)="onScaleChange($event.value)"
          />
          @if (availableScales().length === 0) {
            <p class="help-text">{{ 'library.triad_drill.field.no_scales' | translate }}</p>
          }
        }
        @if (isTouched() && !selectedScaleId()) {
          <span class="error-text">{{ 'validation.triad_drill.scale_required' | translate }}</span>
        }
      </div>

      <!-- Grados -->
      <div class="form-field">
        <label class="form-label">{{ 'library.triad_drill.field.degrees' | translate }}</label>
        @if (!selectedScale()) {
          <p class="help-text">{{ 'library.triad_drill.field.degrees_hint' | translate }}</p>
        } @else {
          <div class="toggle-group">
            @for (degree of availableDegrees(); track degree.index) {
              <span
                class="toggle-chip"
                [class.active]="selectedDegrees().includes(degree.index)"
                [class.major]="degree.quality === 'major'"
                [class.minor]="degree.quality === 'minor'"
                [class.diminished]="degree.quality === 'diminished'"
                (click)="toggleDegree(degree.index)"
                >{{ degree.roman }}</span
              >
            }
          </div>
          <div class="shortcut-row">
            <p-button
              size="small"
              severity="secondary"
              [outlined]="true"
              [label]="'library.triad_drill.field.select_all' | translate"
              [disabled]="readOnly"
              (onClick)="selectAllDegrees()"
            />
            <p-button
              size="small"
              severity="secondary"
              [outlined]="true"
              [label]="'library.triad_drill.field.select_primary' | translate"
              [disabled]="readOnly"
              (onClick)="selectPrimaryDegrees()"
            />
          </div>
        }
        @if (noDegreeSelected() && isTouched() && selectedScale()) {
          <span class="error-text">{{
            'validation.triad_drill.degrees_required' | translate
          }}</span>
        }
      </div>

      <!-- Juegos de cuerdas -->
      <div class="form-field">
        <label class="form-label">{{ 'library.triad_drill.field.string_sets' | translate }}</label>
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
        @if (noStringSetSelected() && isTouched()) {
          <span class="error-text">{{
            'validation.triad_drill.string_sets_required' | translate
          }}</span>
        }
      </div>

      <!-- Ventana de trastes -->
      <div class="form-row">
        <div class="form-field">
          <label class="form-label" for="drill-fret-from">{{
            'library.triad_drill.field.fret_from' | translate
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
            'library.triad_drill.field.fret_to' | translate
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
      @if (isTouched() && form.controls.fretTo.value <= form.controls.fretFrom.value) {
        <span class="error-text">{{ 'validation.triad_drill.fret_range' | translate }}</span>
      }

      <!-- Longitud de secuencia -->
      <div class="form-field">
        <label class="form-label" for="drill-sequence-length">{{
          'library.triad_drill.field.sequence_length' | translate
        }}</label>
        <p-inputnumber
          inputId="drill-sequence-length"
          formControlName="sequenceLength"
          [min]="2"
          [max]="32"
          [showButtons]="true"
          buttonLayout="horizontal"
          incrementButtonIcon="pi pi-plus"
          decrementButtonIcon="pi pi-minus"
        />
      </div>

      <!-- Estrategia de inversión -->
      <div class="form-field">
        <label class="form-label">{{
          'library.triad_drill.field.inversion_mode' | translate
        }}</label>
        <p-selectbutton
          [options]="inversionModeOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="inversionMode()"
          [ngModelOptions]="{ standalone: true }"
          [disabled]="readOnly"
          (onChange)="setInversionMode($event.value)"
        />

        @if (inversionMode() === 'fixed') {
          <div class="form-field conditional-input">
            <label class="form-label">{{
              'library.triad_drill.field.inversion' | translate
            }}</label>
            <p-selectbutton
              [options]="inversionOptions"
              optionLabel="label"
              optionValue="value"
              [ngModel]="inversion()"
              [ngModelOptions]="{ standalone: true }"
              [disabled]="readOnly"
              (onChange)="inversion.set($event.value); isTouched.set(true)"
            />
          </div>
        }
      </div>

      <!-- Modo de avance -->
      <div class="form-field">
        <label class="form-label">{{ 'library.triad_drill.field.advance_mode' | translate }}</label>
        <p-selectbutton
          [options]="advanceModeOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="advanceMode()"
          [ngModelOptions]="{ standalone: true }"
          [allowEmpty]="false"
          [disabled]="readOnly"
          (onChange)="setAdvanceMode($event.value)"
        />

        @if (advanceMode() === 'bpm') {
          <div class="form-field conditional-input">
            <label class="form-label" for="drill-beats-per-chord">{{
              'library.triad_drill.field.beats_per_chord' | translate
            }}</label>
            <p-inputnumber
              inputId="drill-beats-per-chord"
              formControlName="beatsPerChord"
              [min]="1"
              [max]="16"
              [showButtons]="true"
              buttonLayout="horizontal"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
              suffix=" tiempos"
            />
            <p class="help-text">{{ 'library.triad_drill.field.beats_hint' | translate }}</p>
          </div>
        }
      </div>

      <app-validation-summary
        [items]="pendingValidations()"
        [visible]="isTouched() && !canSave()"
      />

      @if (!readOnly) {
        <div class="form-actions">
          <p-button
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="cancelled.emit()"
          />
          <span [pTooltip]="firstValidationMsg()" tooltipPosition="top">
            <p-button
              [label]="'action.save' | translate"
              [loading]="saving"
              [disabled]="!canSave()"
              (onClick)="onSave()"
            />
          </span>
        </div>
      }
    </div>
  `,
})
export class TriadDrillFormComponent implements OnInit {
  @Input() initialValue: TriadDrill | null = null
  @Input() saving = false
  @Input() readOnly = false
  @Output() formSaved = new EventEmitter<TriadDrillFormValue>()
  @Output() cancelled = new EventEmitter<void>()

  private readonly scaleService = inject(ScaleService)
  private readonly t = inject(TranslateService)

  readonly allStringSets = TRIAD_STRING_SETS

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(1)],
    }),
    fretFrom: new FormControl(0, { nonNullable: true }),
    fretTo: new FormControl(12, { nonNullable: true }),
    sequenceLength: new FormControl(8, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(2)],
    }),
    beatsPerChord: new FormControl(4, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)],
    }),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly selectedScaleId = signal<string | null>(null)
  readonly selectedDegrees = signal<number[]>([])
  readonly selectedStringSets = signal<TriadStringSet[]>([])
  readonly inversionMode = signal<TriadDrillInversionMode>('fixed')
  readonly inversion = signal<TriadInversion>('root')
  readonly advanceMode = signal<TriadDrillAdvanceMode>('bpm')
  readonly isTouched = signal(false)

  readonly scalesLoading = signal(true)
  readonly availableScales = signal<Scale[]>([])

  readonly selectedScale = computed<Scale | null>(
    () => this.availableScales().find((s) => s.id === this.selectedScaleId()) ?? null,
  )
  readonly availableDegrees = computed<DegreeInfo[]>(() =>
    this.selectedScale() ? deriveScaleDegrees(this.selectedScale()!) : [],
  )
  readonly noDegreeSelected = computed(() => this.selectedDegrees().length === 0)
  readonly noStringSetSelected = computed(() => this.selectedStringSets().length === 0)

  readonly advanceModeOptions = [
    { value: 'bpm' as const, label: this.t.instant('library.triad_drill.field.advance_bpm') },
    { value: 'manual' as const, label: this.t.instant('library.triad_drill.field.advance_manual') },
  ]

  readonly inversionModeOptions = [
    {
      value: 'fixed' as const,
      label: this.t.instant('library.triad_drill.field.inversion_mode_fixed'),
    },
    {
      value: 'all_three' as const,
      label: this.t.instant('library.triad_drill.field.inversion_mode_all_three'),
    },
    {
      value: 'closest' as const,
      label: this.t.instant('library.triad_drill.field.inversion_mode_closest'),
    },
  ]

  readonly inversionOptions = [
    { value: 'root' as const, label: this.t.instant('library.triad_shape.inversion.root') },
    { value: 'first' as const, label: this.t.instant('library.triad_shape.inversion.first') },
    { value: 'second' as const, label: this.t.instant('library.triad_shape.inversion.second') },
  ]

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    const v = this.formValue()
    if (!this.isTouched()) return []
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.triad_drill.name_required', fieldId: 'drill-name' })
    if (!this.selectedScaleId())
      items.push({ key: 'validation.triad_drill.scale_required', fieldId: 'drill-scale' })
    if (this.noDegreeSelected())
      items.push({ key: 'validation.triad_drill.degrees_required', fieldId: '' })
    if (this.noStringSetSelected())
      items.push({ key: 'validation.triad_drill.string_sets_required', fieldId: '' })
    if ((v.fretTo ?? 0) <= (v.fretFrom ?? 0))
      items.push({ key: 'validation.triad_drill.fret_range', fieldId: 'drill-fret-from' })
    if ((v.sequenceLength ?? 0) < 2)
      items.push({
        key: 'validation.triad_drill.sequence_length',
        fieldId: 'drill-sequence-length',
      })
    if (this.advanceMode() === 'bpm' && (v.beatsPerChord ?? 0) < 1)
      items.push({
        key: 'validation.triad_drill.beats_per_chord',
        fieldId: 'drill-beats-per-chord',
      })
    return items
  })

  readonly canSave = computed(() => {
    const v = this.formValue()
    return (
      this.form.valid &&
      (v.fretTo ?? 0) > (v.fretFrom ?? 0) &&
      !!this.selectedScaleId() &&
      !this.noDegreeSelected() &&
      !this.noStringSetSelected()
    )
  })

  firstValidationMsg(): string | undefined {
    const key = this.pendingValidations()[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  async ngOnInit(): Promise<void> {
    await this.loadScales()
    if (this.initialValue) this.fillFromDrill(this.initialValue)
    if (this.readOnly) this.form.disable({ emitEvent: false })
  }

  private async loadScales(): Promise<void> {
    this.scalesLoading.set(true)
    try {
      this.availableScales.set(await this.scaleService.getAll())
    } finally {
      this.scalesLoading.set(false)
    }
  }

  private fillFromDrill(drill: TriadDrill): void {
    this.form.patchValue({
      name: drill.name,
      fretFrom: drill.fretFrom,
      fretTo: drill.fretTo,
      sequenceLength: drill.sequenceLength,
      beatsPerChord: drill.beatsPerChord,
    })
    this.selectedScaleId.set(drill.scaleId)
    this.advanceMode.set(drill.advanceMode)
    this.selectedDegrees.set([...drill.selectedDegrees])
    this.selectedStringSets.set([...drill.stringSets])
    this.inversionMode.set(drill.inversionMode)
    this.inversion.set(drill.inversion ?? 'root')
    if (drill.advanceMode === 'manual') {
      this.form.controls.beatsPerChord.clearValidators()
      this.form.controls.beatsPerChord.updateValueAndValidity()
    }
  }

  onScaleChange(scaleId: string | null): void {
    if (this.readOnly) return
    this.selectedScaleId.set(scaleId)
    this.selectedDegrees.set([])
    if (scaleId) this.selectedDegrees.set(this.availableDegrees().map((d) => d.index))
    this.isTouched.set(true)
  }

  toggleDegree(index: number): void {
    if (this.readOnly) return
    const current = this.selectedDegrees()
    if (current.includes(index)) {
      if (current.length > 1) this.selectedDegrees.set(current.filter((i) => i !== index))
    } else {
      this.selectedDegrees.set([...current, index].sort((a, b) => a - b))
    }
    this.isTouched.set(true)
  }

  selectAllDegrees(): void {
    if (this.readOnly) return
    this.selectedDegrees.set(this.availableDegrees().map((d) => d.index))
    this.isTouched.set(true)
  }

  selectPrimaryDegrees(): void {
    if (this.readOnly) return
    const majors = this.availableDegrees()
      .filter((d) => d.quality === 'major')
      .map((d) => d.index)
      .slice(0, 3)
    this.selectedDegrees.set(majors.length ? majors : this.availableDegrees().map((d) => d.index))
    this.isTouched.set(true)
  }

  toggleStringSet(stringSet: TriadStringSet): void {
    if (this.readOnly) return
    this.selectedStringSets.update((arr) =>
      arr.includes(stringSet) ? arr.filter((s) => s !== stringSet) : [...arr, stringSet],
    )
    this.isTouched.set(true)
  }

  setInversionMode(mode: TriadDrillInversionMode): void {
    if (this.readOnly) return
    this.inversionMode.set(mode)
    this.isTouched.set(true)
  }

  setAdvanceMode(mode: TriadDrillAdvanceMode): void {
    if (this.readOnly) return
    this.advanceMode.set(mode)
    if (mode === 'manual') {
      this.form.controls.beatsPerChord.clearValidators()
    } else {
      this.form.controls.beatsPerChord.setValidators([Validators.required, Validators.min(1)])
    }
    this.form.controls.beatsPerChord.updateValueAndValidity()
  }

  onSave(): void {
    if (this.readOnly) return
    this.isTouched.set(true)
    if (!this.canSave()) return
    const raw = this.form.getRawValue()
    this.formSaved.emit({
      name: raw.name.trim(),
      scaleId: this.selectedScaleId()!,
      selectedDegrees: this.selectedDegrees(),
      stringSets: this.selectedStringSets(),
      inversionMode: this.inversionMode(),
      inversion: this.inversionMode() === 'fixed' ? this.inversion() : null,
      fretFrom: raw.fretFrom,
      fretTo: raw.fretTo,
      sequenceLength: raw.sequenceLength,
      advanceMode: this.advanceMode(),
      beatsPerChord: raw.beatsPerChord,
    })
  }
}
