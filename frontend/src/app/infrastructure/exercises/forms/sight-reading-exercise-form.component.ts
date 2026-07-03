import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import {
  FormsModule,
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators,
} from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Select } from 'primeng/select'
import { SelectButton } from 'primeng/selectbutton'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Checkbox } from 'primeng/checkbox'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Message } from 'primeng/message'
import { Tag } from 'primeng/tag'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { Tooltip } from 'primeng/tooltip'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { ScaleService } from '../../../application/scale.service'
import type { Exercise } from '../../../domain/exercise'
import type { Scale } from '../../../domain/scale'
import type {
  SightReadingTimeSignature,
  MelodicContour,
  NoteRangeEntry,
} from '../../../domain/sight-reading'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

interface NoteRangeDraft {
  id: string
  name: string
  from: string
  to: string
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const OCTAVES = [3, 4, 5, 6]
const WRITTEN_NOTE_OPTIONS = OCTAVES.flatMap((oct) =>
  NOTES.map((n) => ({ value: `${n}${oct}`, label: `${n}${oct}` })),
)

@Component({
  selector: 'app-sight-reading-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    Select,
    SelectButton,
    InputText,
    InputNumber,
    Checkbox,
    ToggleSwitch,
    Message,
    Tag,
    ConfirmDialog,
    Toast,
    Skeleton,
    Tooltip,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        flex: 1;
        text-align: center;
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .validation-bar {
        padding: 0 24px 12px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
        max-width: 720px;
        margin: 0 auto;
      }
      .form-section {
        padding-top: 20px;
        margin-top: 20px;
        border-top: 1px solid var(--surface-border);
      }
      .form-section:first-of-type {
        padding-top: 0;
        margin-top: 0;
        border-top: none;
      }
      .section-title {
        font-size: var(--text-base);
        font-weight: 700;
        color: var(--text-color);
        margin: 0 0 16px 0;
      }
      .section-hint {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: -8px 0 16px 0;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 16px;
      }
      .field:last-child {
        margin-bottom: 0;
      }
      .field--inline {
        flex-direction: row;
        align-items: center;
        gap: 8px;
      }
      .field--compact {
        margin-bottom: 0;
      }
      .field-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .field-hint {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 4px 0 0 0;
      }
      .optional {
        font-weight: 400;
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-transform: none;
        letter-spacing: 0;
        margin-left: 4px;
      }
      .picker-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .scale-select {
        flex: 1;
      }
      .figures-row {
        display: flex;
        gap: 16px;
        flex-wrap: wrap;
      }
      .figure-check {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: var(--text-sm);
        color: var(--text-color);
      }
      .range-card {
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        padding: 14px 16px;
        margin-bottom: 12px;
      }
      .range-card__header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }
      .range-card__index {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: var(--surface-border);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: var(--text-xs);
        font-weight: 700;
        color: var(--text-color-secondary);
        flex-shrink: 0;
      }
      .range-card__actions {
        margin-left: auto;
        display: flex;
        gap: 2px;
      }
      .range-from-to {
        display: flex;
        align-items: flex-end;
        gap: 8px;
        flex-wrap: wrap;
      }
      .range-from-to .field--compact {
        flex: 1;
        min-width: 100px;
      }
      .range-separator {
        font-size: var(--text-base);
        color: var(--text-color-secondary);
        padding-bottom: 6px;
        flex-shrink: 0;
      }
      .add-range-row {
        margin-top: 4px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar h1 {
          font-size: var(--text-base);
        }
      }
      @media (max-width: 479px) {
        .figures-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
        }
        .range-from-to {
          flex-direction: column;
          align-items: stretch;
        }
        .range-separator {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          [ariaLabel]="'action.back' | translate"
          (onClick)="navigateBack()"
        />
        <h1>
          @if (isEditMode()) {
            {{ exercise()?.name }}
          } @else {
            {{ 'exercise.sight_reading.new_title' | translate }}
          }
        </h1>
        @if (loading()) {
          <p-skeleton width="80px" height="36px" />
        } @else {
          <span [pTooltip]="firstValidationKey() | translate" tooltipPosition="top">
            <p-button
              [label]="'action.save' | translate"
              [disabled]="!canSave()"
              (onClick)="onSave()"
            />
          </span>
        }
      </div>
      @if (isTouched() && !canSave()) {
        <div class="validation-bar">
          <app-validation-summary [items]="pendingValidations()" />
        </div>
      }
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="150px" styleClass="w-full" />
      </div>
    }

    @if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.load_error' | translate" />
      </div>
    }

    @if (!loading() && !loadError()) {
      <div class="page-content">
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <p-card [header]="'exercise.section.sight_reading' | translate">
          <div class="sight-reading-form" [formGroup]="form">
            <!-- Sección 1: Escala -->
            <div class="form-section">
              <h3 class="section-title">
                {{ 'exercise.sight_reading.section.scale' | translate }}
              </h3>

              <div class="field">
                <label class="field-label" for="field-sr-scale">{{
                  'exercise.sight_reading.field.scale' | translate
                }}</label>
                <div class="picker-row">
                  @if (scalesLoading()) {
                    <p-skeleton height="40px" styleClass="scale-select" />
                  } @else {
                    <p-select
                      id="field-sr-scale"
                      [options]="allScales()"
                      [formControl]="form.controls.scaleId"
                      optionLabel="name"
                      optionValue="id"
                      [placeholder]="'exercise.sight_reading.scale_placeholder' | translate"
                      [filter]="true"
                      filterBy="name"
                      styleClass="scale-select"
                      (onChange)="onScaleSelected($event)"
                    />
                  }
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-external-link"
                    [pTooltip]="'exercise.sight_reading.go_to_library' | translate"
                    tooltipPosition="top"
                    (onClick)="router.navigate(['/library/scales'])"
                  />
                </div>
              </div>

              @if (!form.controls.scaleId.value) {
                <p-message
                  severity="info"
                  [text]="'exercise.sight_reading.no_scale_selected' | translate"
                />
              }

              @if (selectedScale(); as scale) {
                @if (scale.fingerings.length > 0) {
                  <div class="field">
                    <label class="field-label" for="field-sr-fingering">{{
                      'exercise.sight_reading.field.fingering' | translate
                    }}</label>
                    <p-select
                      id="field-sr-fingering"
                      [options]="scale.fingerings"
                      [formControl]="form.controls.scaleFingerId"
                      optionLabel="label"
                      optionValue="id"
                      [placeholder]="'exercise.sight_reading.fingering_placeholder' | translate"
                      (onChange)="isTouched.set(true)"
                    />
                    <p-message
                      severity="warn"
                      [text]="'exercise.sight_reading.fingering_required_note' | translate"
                    />
                  </div>
                } @else {
                  <p-message
                    severity="warn"
                    [text]="'exercise.sight_reading.no_fingerings' | translate"
                  />
                }
              }
            </div>

            <!-- Sección 2: Configuración rítmica -->
            <div class="form-section">
              <h3 class="section-title">
                {{ 'exercise.sight_reading.section.rhythm' | translate }}
              </h3>

              <div class="field">
                <label class="field-label">{{
                  'exercise.sight_reading.field.time_signature' | translate
                }}</label>
                <p-selectbutton
                  [options]="timeSignatureOptions"
                  [formControl]="form.controls.timeSignature"
                  optionLabel="label"
                  optionValue="value"
                  [allowEmpty]="false"
                />
              </div>

              <div class="field">
                <label class="field-label" for="field-sr-barcount">{{
                  'exercise.sight_reading.field.bar_count' | translate
                }}</label>
                <p-inputnumber
                  inputId="field-sr-barcount"
                  [formControl]="form.controls.barCount"
                  [min]="1"
                  [max]="64"
                  [inputStyle]="{ width: '80px' }"
                />
              </div>

              <div class="field">
                <label class="field-label">{{
                  'exercise.sight_reading.field.note_figures' | translate
                }}</label>
                <div class="figures-row">
                  <div class="figure-check">
                    <p-checkbox
                      inputId="fig-half"
                      [formControl]="form.controls.figureHalf"
                      [binary]="true"
                    />
                    <label for="fig-half">{{
                      'exercise.sight_reading.figure.half' | translate
                    }}</label>
                  </div>
                  <div class="figure-check">
                    <p-checkbox
                      inputId="fig-quarter"
                      [formControl]="form.controls.figureQuarter"
                      [binary]="true"
                    />
                    <label for="fig-quarter">{{
                      'exercise.sight_reading.figure.quarter' | translate
                    }}</label>
                  </div>
                  <div class="figure-check">
                    <p-checkbox
                      inputId="fig-eighth"
                      [formControl]="form.controls.figureEighth"
                      [binary]="true"
                    />
                    <label for="fig-eighth">{{
                      'exercise.sight_reading.figure.eighth' | translate
                    }}</label>
                  </div>
                  <div class="figure-check">
                    <p-checkbox
                      inputId="fig-sixteenth"
                      [formControl]="form.controls.figureSixteenth"
                      [binary]="true"
                    />
                    <label for="fig-sixteenth">{{
                      'exercise.sight_reading.figure.sixteenth' | translate
                    }}</label>
                  </div>
                </div>
                @if (noFigureSelected()) {
                  <p-message
                    severity="error"
                    [text]="'exercise.sight_reading.figures_required' | translate"
                  />
                }
              </div>

              <div class="field field--inline">
                <p-toggleswitch inputId="sr-rests" [formControl]="form.controls.includeRests" />
                <label for="sr-rests">{{
                  'exercise.sight_reading.field.include_rests' | translate
                }}</label>
              </div>

              <div class="field">
                <label class="field-label">{{
                  'exercise.sight_reading.field.melodic_contour' | translate
                }}</label>
                <p-selectbutton
                  [options]="melodicContourOptions"
                  [formControl]="form.controls.melodicContour"
                  optionLabel="label"
                  optionValue="value"
                  [allowEmpty]="false"
                />
              </div>
            </div>

            <!-- Sección 3: Rangos de notas -->
            <div class="form-section">
              <h3 class="section-title">
                {{ 'exercise.sight_reading.section.note_ranges' | translate }}
              </h3>
              <p class="section-hint">
                {{ 'exercise.sight_reading.note_ranges_hint' | translate }}
              </p>

              @for (range of noteRanges(); track range.id; let i = $index) {
                <div class="range-card">
                  <div class="range-card__header">
                    <span class="range-card__index">{{ i + 1 }}</span>
                    @if (i === 0 && noteRanges().length > 1) {
                      <p-tag
                        severity="secondary"
                        [value]="'exercise.sight_reading.range.default_badge' | translate"
                      />
                    }
                    <div class="range-card__actions">
                      <p-button
                        icon="pi pi-arrow-up"
                        [text]="true"
                        size="small"
                        severity="secondary"
                        [disabled]="i === 0"
                        (onClick)="moveRange(i, -1)"
                        [ariaLabel]="'action.move_up' | translate"
                      />
                      <p-button
                        icon="pi pi-arrow-down"
                        [text]="true"
                        size="small"
                        severity="secondary"
                        [disabled]="i === noteRanges().length - 1"
                        (onClick)="moveRange(i, 1)"
                        [ariaLabel]="'action.move_down' | translate"
                      />
                      <p-button
                        icon="pi pi-times"
                        [text]="true"
                        size="small"
                        severity="danger"
                        [disabled]="noteRanges().length === 1"
                        (onClick)="removeRange(i)"
                        [ariaLabel]="'action.remove' | translate"
                      />
                    </div>
                  </div>

                  <div class="field">
                    <label class="field-label" [for]="'range-name-' + i"
                      >{{ 'exercise.sight_reading.range.name' | translate
                      }}<span class="optional">({{ 'form.optional' | translate }})</span></label
                    >
                    <input
                      pInputText
                      [id]="'range-name-' + i"
                      [(ngModel)]="range.name"
                      [ngModelOptions]="{ standalone: true }"
                      [placeholder]="rangeDisplayName(range)"
                      (ngModelChange)="onRangeChanged()"
                      style="width:100%"
                    />
                  </div>

                  <div class="range-from-to">
                    <div class="field field--compact">
                      <label class="field-label" [for]="'range-from-' + i">{{
                        'exercise.sight_reading.range.from' | translate
                      }}</label>
                      <p-select
                        [id]="'range-from-' + i"
                        [options]="writtenNoteOptions"
                        [(ngModel)]="range.from"
                        [ngModelOptions]="{ standalone: true }"
                        optionLabel="label"
                        optionValue="value"
                        (onChange)="onRangeChanged()"
                      />
                    </div>
                    <span class="range-separator">→</span>
                    <div class="field field--compact">
                      <label class="field-label" [for]="'range-to-' + i">{{
                        'exercise.sight_reading.range.to' | translate
                      }}</label>
                      <p-select
                        [id]="'range-to-' + i"
                        [options]="writtenNoteOptions"
                        [(ngModel)]="range.to"
                        [ngModelOptions]="{ standalone: true }"
                        optionLabel="label"
                        optionValue="value"
                        (onChange)="onRangeChanged()"
                      />
                    </div>
                  </div>

                  @if (!rangeIsValid(range)) {
                    <p-message
                      severity="error"
                      [text]="'exercise.sight_reading.range.invalid' | translate"
                    />
                  }
                </div>
              }

              <div class="add-range-row">
                <p-button
                  type="button"
                  severity="secondary"
                  [outlined]="true"
                  size="small"
                  icon="pi pi-plus"
                  [label]="'exercise.sight_reading.add_range' | translate"
                  (onClick)="addRange()"
                />
              </div>
            </div>

            <!-- Sección 4: Pantalla de preparación -->
            <div class="form-section">
              <h3 class="section-title">
                {{ 'exercise.sight_reading.section.execution' | translate }}
              </h3>
              <div class="field field--inline">
                <p-toggleswitch
                  inputId="sr-prep-screen"
                  [formControl]="form.controls.showPreparationScreen"
                />
                <label for="sr-prep-screen">{{
                  'exercise.sight_reading.field.show_preparation_screen' | translate
                }}</label>
              </div>
              <p class="field-hint">
                {{
                  (form.controls.showPreparationScreen.value
                    ? 'exercise.sight_reading.prep_screen_hint.on'
                    : 'exercise.sight_reading.prep_screen_hint.off'
                  ) | translate
                }}
              </p>
            </div>
          </div>
        </p-card>
      </div>
    }
  `,
})
export class SightReadingExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly scaleService = inject(ScaleService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly scalesLoading = signal(true)
  readonly allScales = signal<Scale[]>([])
  readonly selectedScale = signal<Scale | null>(null)
  readonly noteRanges = signal<NoteRangeDraft[]>([
    { id: crypto.randomUUID(), name: '', from: 'E4', to: 'F5' },
  ])

  readonly writtenNoteOptions = WRITTEN_NOTE_OPTIONS
  readonly timeSignatureOptions = [
    { value: '4/4' as const, label: '4/4' },
    { value: '3/4' as const, label: '3/4' },
    { value: '2/4' as const, label: '2/4' },
  ]
  readonly melodicContourOptions = [
    {
      value: 'stepwise' as const,
      label: this.t.instant('exercise.sight_reading.contour.stepwise'),
    },
    { value: 'mixed' as const, label: this.t.instant('exercise.sight_reading.contour.mixed') },
    { value: 'random' as const, label: this.t.instant('exercise.sight_reading.contour.random') },
  ]

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    scaleId: new FormControl<string | null>(null, { validators: [Validators.required] }),
    scaleFingerId: new FormControl<string | null>(null, { validators: [Validators.required] }),
    timeSignature: new FormControl<SightReadingTimeSignature>('4/4', { nonNullable: true }),
    barCount: new FormControl(8, { nonNullable: true, validators: [Validators.min(1)] }),
    figureHalf: new FormControl(false, { nonNullable: true }),
    figureQuarter: new FormControl(true, { nonNullable: true }),
    figureEighth: new FormControl(true, { nonNullable: true }),
    figureSixteenth: new FormControl(false, { nonNullable: true }),
    includeRests: new FormControl(false, { nonNullable: true }),
    melodicContour: new FormControl<MelodicContour>('mixed', { nonNullable: true }),
    showPreparationScreen: new FormControl(true, { nonNullable: true }),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly noFigureSelected = computed(() => {
    const v = this.formValue()
    return !v.figureHalf && !v.figureQuarter && !v.figureEighth && !v.figureSixteenth
  })

  readonly canSave = computed(() => {
    this.formValue()
    return (
      this.form.valid &&
      !!this.form.controls.scaleId.value &&
      !!this.form.controls.scaleFingerId.value &&
      !this.noFigureSelected() &&
      this.noteRanges().length >= 1 &&
      this.noteRanges().every((r) => this.rangeIsValid(r))
    )
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const v = this.formValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty === null || v.difficulty === undefined)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!v.categoryIds?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!this.form.controls.scaleId.value)
      items.push({ key: 'validation.sight_reading.scale_required', fieldId: 'field-sr-scale' })
    else if (!this.form.controls.scaleFingerId.value)
      items.push({
        key: 'validation.sight_reading.fingering_required',
        fieldId: 'field-sr-fingering',
      })
    if (this.noFigureSelected())
      items.push({ key: 'validation.sight_reading.figures_required', fieldId: '' })
    if (!this.noteRanges().every((r) => this.rangeIsValid(r)))
      items.push({ key: 'validation.sight_reading.range_invalid', fieldId: '' })
    return items
  })

  readonly firstValidationKey = computed(() => this.pendingValidations()[0]?.key ?? '')

  async ngOnInit(): Promise<void> {
    void this.loadScales()
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillFromExercise(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  onScaleSelected(event: { value: string }): void {
    this.form.controls.scaleFingerId.setValue(null)
    void this.loadScaleWithFingerings(event.value)
    this.isTouched.set(true)
  }

  addRange(): void {
    this.noteRanges.update((rs) => [
      ...rs,
      { id: crypto.randomUUID(), name: '', from: 'E4', to: 'F5' },
    ])
    this.isTouched.set(true)
  }

  removeRange(index: number): void {
    if (this.noteRanges().length <= 1) return
    this.noteRanges.update((rs) => rs.filter((_, i) => i !== index))
    this.isTouched.set(true)
  }

  moveRange(index: number, delta: number): void {
    const rs = [...this.noteRanges()]
    const target = index + delta
    if (target < 0 || target >= rs.length) return
    ;[rs[index], rs[target]] = [rs[target], rs[index]]
    this.noteRanges.set(rs)
    this.isTouched.set(true)
  }

  onRangeChanged(): void {
    this.noteRanges.update((rs) => [...rs])
    this.isTouched.set(true)
  }

  rangeDisplayName(range: NoteRangeDraft): string {
    return range.name?.trim() ? range.name : `${range.from}–${range.to}`
  }

  rangeIsValid(range: NoteRangeDraft): boolean {
    return this.writtenNoteIndex(range.from) < this.writtenNoteIndex(range.to)
  }

  private writtenNoteIndex(note: string): number {
    return WRITTEN_NOTE_OPTIONS.findIndex((o) => o.value === note)
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const raw = this.form.getRawValue()
    const payload = {
      version: 1 as const,
      scaleId: raw.scaleId!,
      scaleFingerId: raw.scaleFingerId!,
      timeSignature: raw.timeSignature,
      barCount: raw.barCount,
      noteFigures: {
        half: raw.figureHalf,
        quarter: raw.figureQuarter,
        eighth: raw.figureEighth,
        sixteenth: raw.figureSixteenth,
      },
      includeRests: raw.includeRests,
      melodicContour: raw.melodicContour,
      noteRanges: this.noteRanges().map(
        ({ name, from, to }): NoteRangeEntry => ({ ...(name.trim() ? { name } : {}), from, to }),
      ),
      showPreparationScreen: raw.showPreparationScreen,
    }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'sight_reading' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'sight_reading' as const,
          payload,
        })
        for (const file of this.baseFields?.getStagedFiles() ?? []) {
          await this.attachmentService.upload(created.id, file)
        }
        for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
          await this.bookRefService.create(created.id, ref)
        }
      }
      void this.router.navigate(['/exercises'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise.save_error'),
      })
    }
  }

  private fillFromExercise(ex: Exercise): void {
    const p = ex.payload as Record<string, unknown> | undefined
    if (!p) return
    this.form.patchValue({
      scaleId: (p['scaleId'] as string) ?? null,
      scaleFingerId: (p['scaleFingerId'] as string) ?? null,
      timeSignature: (p['timeSignature'] as SightReadingTimeSignature) ?? '4/4',
      barCount: (p['barCount'] as number) ?? 8,
      figureHalf: !!(p['noteFigures'] as Record<string, boolean>)?.['half'],
      figureQuarter: !!(p['noteFigures'] as Record<string, boolean>)?.['quarter'],
      figureEighth: !!(p['noteFigures'] as Record<string, boolean>)?.['eighth'],
      figureSixteenth: !!(p['noteFigures'] as Record<string, boolean>)?.['sixteenth'],
      includeRests: !!p['includeRests'],
      melodicContour: (p['melodicContour'] as MelodicContour) ?? 'mixed',
      showPreparationScreen: p['showPreparationScreen'] !== false,
    })
    const ranges = (p['noteRanges'] as NoteRangeEntry[]) ?? []
    if (ranges.length) {
      this.noteRanges.set(
        ranges.map((r) => ({
          id: crypto.randomUUID(),
          name: r.name ?? '',
          from: r.from,
          to: r.to,
        })),
      )
    }
    if (p['scaleId']) void this.loadScaleWithFingerings(p['scaleId'] as string)
  }

  private async loadScales(): Promise<void> {
    this.scalesLoading.set(true)
    try {
      this.allScales.set(await this.scaleService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('exercise.sight_reading.scales_load_error'),
      })
    } finally {
      this.scalesLoading.set(false)
    }
  }

  private async loadScaleWithFingerings(id: string): Promise<void> {
    try {
      this.selectedScale.set(await this.scaleService.getById(id))
    } catch {
      this.selectedScale.set(null)
    }
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      this.fillFromExercise(ex)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
