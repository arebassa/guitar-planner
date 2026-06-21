import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { NgClass } from '@angular/common'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { FloatLabel } from 'primeng/floatlabel'
import { InputNumber } from 'primeng/inputnumber'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { SelectButton } from 'primeng/selectbutton'
import { Tag } from 'primeng/tag'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { AttachmentService } from '../../../application/attachment.service'
import { ExerciseService } from '../../../application/exercise.service'
import { VariationService } from '../../../application/variation.service'
import type { Exercise } from '../../../domain/exercise'
import type { Variation, VariationState } from '../../../domain/variation'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

type StrokeType = 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'

interface PatternCell {
  beat: number
  stroke: StrokeType
}

interface GridCell {
  index: number
  beatLabel: string
  stroke: StrokeType | null
  isBeatStart: boolean
}

const STROKE_CYCLE: StrokeType[] = ['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest']

const STROKE_ICONS: Record<StrokeType, string> = {
  down: '↓',
  up: '↑',
  muted: '✕',
  accent_down: '↓!',
  accent_up: '↑!',
  rest: '—',
}

const STROKE_LEGEND: { stroke: StrokeType; icon: string; labelKey: string }[] = [
  { stroke: 'down', icon: '↓', labelKey: 'exercise.strumming.stroke.down' },
  { stroke: 'up', icon: '↑', labelKey: 'exercise.strumming.stroke.up' },
  { stroke: 'muted', icon: '✕', labelKey: 'exercise.strumming.stroke.muted' },
  { stroke: 'accent_down', icon: '↓!', labelKey: 'exercise.strumming.stroke.accent_down' },
  { stroke: 'accent_up', icon: '↑!', labelKey: 'exercise.strumming.stroke.accent_up' },
  { stroke: 'rest', icon: '—', labelKey: 'exercise.strumming.stroke.rest' },
]

const TIME_SIGNATURE_OPTIONS = [
  { label: '4/4', value: '4/4' },
  { label: '3/4', value: '3/4' },
  { label: '2/4', value: '2/4' },
  { label: '6/8', value: '6/8' },
]

const SUBDIVISION_OPTIONS = [
  { label: '8va', value: 'eighth' },
  { label: '16va', value: 'sixteenth' },
]

function beatsPerBar(ts: string): number {
  return ts === '6/8' ? 6 : parseInt(ts.split('/')[0], 10)
}

function cellsPerBeat(sub: string): number {
  return sub === 'sixteenth' ? 4 : 2
}

function buildBeatLabel(beatIndex: number, subdivIndex: number, sub: string): string {
  const beat = beatIndex + 1
  if (sub === 'sixteenth') {
    return `${beat}${['', 'e', '+', 'a'][subdivIndex]}`
  }
  return subdivIndex === 0 ? `${beat}` : `${beat}+`
}

@Component({
  selector: 'app-strumming-exercise-form',
  standalone: true,
  imports: [
    NgClass,
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Card,
    FloatLabel,
    InputText,
    InputNumber,
    SelectButton,
    Message,
    Tag,
    ConfirmDialog,
    Toast,
    Skeleton,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
  ],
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
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }
      .fields-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      .pattern-grid-wrap {
        overflow-x: auto;
        padding-bottom: 8px;
      }
      .pattern-grid {
        display: grid;
        gap: 4px;
        min-width: max-content;
      }
      .grid-cell {
        width: 40px;
        height: 56px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        cursor: pointer;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-size: 0.7rem;
        padding: 2px;
        transition:
          background 0.1s,
          border-color 0.1s;
      }
      .grid-cell:hover {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }
      .grid-cell--beat-start {
        border-left: 2px solid var(--primary-color);
      }
      .grid-cell--active {
        background: rgba(193, 125, 60, 0.12);
      }
      .stroke-icon {
        font-size: 1rem;
        font-weight: 700;
        line-height: 1;
      }
      .stroke-accent_down .stroke-icon,
      .stroke-accent_up .stroke-icon {
        color: var(--primary-color);
        font-size: 1.1rem;
      }
      .stroke-muted .stroke-icon {
        color: var(--text-color-secondary);
      }
      .beat-label {
        font-size: 0.6rem;
        color: var(--text-color-secondary);
      }
      .pattern-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 8px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .variation-card {
        max-width: 480px;
      }
      .variation-card__footer {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      .variation-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
        max-width: 480px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .fields-grid {
          grid-template-columns: 1fr;
        }
        .variation-card,
        .variation-form {
          max-width: 100%;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <!-- Sticky header -->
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
            {{ 'exercise.strumming.new_title' | translate }}
          }
        </h1>
        @if (loading()) {
          <p-skeleton width="80px" height="36px" />
        } @else {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="form.invalid || !isTouched()"
            (onClick)="onSave()"
          />
        }
      </div>
      @if (isTouched() && form.invalid) {
        <div style="padding: 0 24px 12px">
          <app-validation-summary [items]="pendingValidations()" />
        </div>
      }
    </div>

    <!-- Loading -->
    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      </div>
    }

    <!-- Error -->
    @if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.load_error' | translate" />
      </div>
    }

    <!-- Form -->
    @if (!loading() && !loadError()) {
      <div class="page-content">
        <!-- Sections 1-4 (shared) -->
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <!-- Section 5: Strumming -->
        <p-card [header]="'exercise.section.strumming' | translate">
          <div style="display: flex; flex-direction: column; gap: 20px;">
            <div class="fields-grid">
              <div class="field">
                <label for="field-time-signature">{{
                  'exercise.strumming.time_signature' | translate
                }}</label>
                <p-selectbutton
                  id="field-time-signature"
                  [options]="timeSignatureOptions"
                  [formControl]="form.controls.timeSignature"
                />
              </div>
              <div class="field">
                <label for="field-subdivision">{{
                  'exercise.strumming.subdivision' | translate
                }}</label>
                <p-selectbutton
                  id="field-subdivision"
                  [options]="subdivisionOptions"
                  [formControl]="form.controls.subdivision"
                />
              </div>
              <div class="field">
                <label for="field-bars">{{ 'exercise.strumming.bars' | translate }}</label>
                <p-inputnumber
                  id="field-bars"
                  [formControl]="form.controls.bars"
                  [min]="1"
                  [max]="8"
                  [showButtons]="true"
                  [step]="1"
                />
              </div>
              <div class="field">
                <label for="field-generation-mode">{{
                  'exercise.strumming.generation_mode' | translate
                }}</label>
                <p-selectbutton
                  id="field-generation-mode"
                  [options]="generationModeOptions"
                  [formControl]="form.controls.generationMode"
                >
                  <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
                </p-selectbutton>
              </div>
            </div>

            <!-- Pattern grid -->
            <div>
              <div class="pattern-grid-wrap">
                <div
                  class="pattern-grid"
                  [style.grid-template-columns]="'repeat(' + cellsPerBar() + ', 40px)'"
                >
                  @for (cell of gridCells(); track cell.index) {
                    <button
                      type="button"
                      class="grid-cell"
                      [class.grid-cell--beat-start]="cell.isBeatStart"
                      [class.grid-cell--active]="cell.stroke !== null"
                      [ngClass]="cell.stroke ? 'stroke-' + cell.stroke : ''"
                      [title]="cell.stroke ?? ''"
                      (click)="toggleCell(cell.index)"
                    >
                      <span class="beat-label">{{ cell.beatLabel }}</span>
                      <span class="stroke-icon">{{ strokeIcon(cell.stroke) }}</span>
                    </button>
                  }
                </div>
              </div>
              <div class="pattern-legend">
                @for (entry of strokeLegend; track entry.stroke) {
                  <span class="legend-item">
                    <span class="stroke-icon">{{ entry.icon }}</span>
                    <span>{{ entry.labelKey | translate }}</span>
                  </span>
                }
              </div>
            </div>
          </div>
        </p-card>

        <!-- Section 6: Variaciones (edit mode only) -->
        @if (isEditMode()) {
          <p-card [header]="'exercise.section.variations' | translate">
            <div style="display: flex; flex-direction: column; gap: 16px;">
              @if (variations().length === 0) {
                <p-message severity="info" [text]="'exercise.variations.empty' | translate" />
              }

              @for (variation of variations(); track variation.id) {
                <p-card class="variation-card">
                  <ng-template #header>
                    <div
                      style="display: flex; align-items: center; gap: 8px; padding: 12px 16px 0;"
                    >
                      <span>{{ variation.name }}</span>
                      <p-tag
                        [severity]="variationStateSeverity(variation.state)"
                        [value]="'variation.state.' + variation.state | translate"
                      />
                    </div>
                  </ng-template>
                  <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem;">
                    <span>BPM: {{ variation.bpm ?? ('variation.inherited' | translate) }}</span>
                    @if (variation.payload?.['repetitions']) {
                      <span
                        >{{ 'exercise.strumming.repetitions' | translate }}:
                        {{ variation.payload!['repetitions'] }}</span
                      >
                    }
                  </div>
                  <ng-template #footer>
                    <div class="variation-card__footer">
                      <p-button
                        [text]="true"
                        icon="pi pi-pencil"
                        [ariaLabel]="'action.edit' | translate"
                        (onClick)="editVariation(variation)"
                      />
                      <p-button
                        [text]="true"
                        severity="danger"
                        icon="pi pi-archive"
                        [ariaLabel]="'action.archive' | translate"
                        (onClick)="archiveVariation(variation)"
                      />
                    </div>
                  </ng-template>
                </p-card>
              }

              @if (!showVariationForm()) {
                <p-button
                  [outlined]="true"
                  icon="pi pi-plus"
                  [label]="'exercise.strumming.add_variation' | translate"
                  (onClick)="showVariationForm.set(true)"
                />
              }

              @if (showVariationForm()) {
                <div class="variation-form">
                  <p-floatlabel>
                    <input
                      pInputText
                      id="field-var-name"
                      [formControl]="variationForm.controls.name"
                      style="width: 100%"
                    />
                    <label for="field-var-name">{{ 'variation.field.name' | translate }}</label>
                  </p-floatlabel>

                  <div class="field">
                    <label for="field-var-bpm">{{ 'variation.field.bpm' | translate }}</label>
                    <p-inputnumber
                      id="field-var-bpm"
                      [formControl]="variationForm.controls.bpm"
                      [showButtons]="true"
                      buttonLayout="stacked"
                      [step]="5"
                      [min]="20"
                      [max]="300"
                      suffix=" bpm"
                    />
                  </div>

                  <div class="field">
                    <label for="field-var-repetitions">{{
                      'exercise.strumming.repetitions' | translate
                    }}</label>
                    <p-inputnumber
                      id="field-var-repetitions"
                      [formControl]="variationForm.controls.repetitions"
                      [showButtons]="true"
                      [step]="1"
                      [min]="1"
                      [max]="32"
                    />
                  </div>

                  <div class="form-actions">
                    <p-button
                      [outlined]="true"
                      severity="secondary"
                      [label]="'action.cancel' | translate"
                      (onClick)="cancelVariationForm()"
                    />
                    <p-button
                      [label]="'action.save' | translate"
                      [disabled]="variationForm.invalid"
                      (onClick)="saveVariation()"
                    />
                  </div>
                </div>
              }
            </div>
          </p-card>
        }
      </div>
    }
  `,
})
export class StrummingExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly variationService = inject(VariationService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly showVariationForm = signal(false)
  readonly variationToEdit = signal<Variation | null>(null)
  readonly variations = signal<Variation[]>([])
  readonly pattern = signal<PatternCell[]>([])

  readonly timeSignatureOptions = TIME_SIGNATURE_OPTIONS
  readonly subdivisionOptions = SUBDIVISION_OPTIONS
  readonly strokeLegend = STROKE_LEGEND

  readonly generationModeOptions = [
    { label: 'exercise.generation.fixed', value: 'fixed' },
    { label: 'exercise.generation.random', value: 'random' },
  ]

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    timeSignature: new FormControl('4/4', { nonNullable: true }),
    subdivision: new FormControl('sixteenth', { nonNullable: true }),
    bars: new FormControl(1, { nonNullable: true }),
    generationMode: new FormControl('fixed', { nonNullable: true }),
  })

  variationForm = new FormGroup({
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    bpm: new FormControl<number | null>(null),
    repetitions: new FormControl<number | null>(null),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly cellsPerBar = computed(() => {
    const v = this.formValue()
    return cellsPerBeat(v.subdivision ?? 'sixteenth') * beatsPerBar(v.timeSignature ?? '4/4')
  })

  readonly gridCells = computed<GridCell[]>(() => {
    const v = this.formValue()
    const ts = v.timeSignature ?? '4/4'
    const sub = v.subdivision ?? 'sixteenth'
    const bars = v.bars ?? 1
    const bpb = beatsPerBar(ts)
    const cpb = cellsPerBeat(sub)
    const total = bpb * cpb * bars
    const pat = this.pattern()
    return Array.from({ length: total }, (_, i) => {
      const posInBar = i % (bpb * cpb)
      const beatIndex = Math.floor(posInBar / cpb)
      const subdivIndex = posInBar % cpb
      const cell = pat.find((c) => c.beat === i)
      return {
        index: i,
        beatLabel: buildBeatLabel(beatIndex, subdivIndex, sub),
        stroke: cell ? cell.stroke : null,
        isBeatStart: subdivIndex === 0,
      }
    })
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const v = this.formValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim()) {
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    }
    if (v.difficulty === null || v.difficulty === undefined) {
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    }
    if (!v.categoryIds?.length) {
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillTypeFields(this.exerciseInput)
      await this.loadVariations(this.exerciseInput.id)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/exercises'])
  }

  toggleCell(index: number): void {
    const current = this.pattern()
    const existing = current.find((c) => c.beat === index)
    if (!existing) {
      this.pattern.set([...current, { beat: index, stroke: 'down' }])
      return
    }
    const next = STROKE_CYCLE[STROKE_CYCLE.indexOf(existing.stroke) + 1]
    if (!next) {
      this.pattern.set(current.filter((c) => c.beat !== index))
    } else {
      this.pattern.set(current.map((c) => (c.beat === index ? { ...c, stroke: next } : c)))
    }
  }

  strokeIcon(stroke: StrokeType | null): string {
    return stroke ? STROKE_ICONS[stroke] : ''
  }

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const payload = {
      ...extractBaseExercisePayload(this.form),
      type: 'strumming' as const,
      payload: {
        version: 1,
        timeSignature: this.form.controls.timeSignature.value,
        subdivision: this.form.controls.subdivision.value,
        bars: this.form.controls.bars.value,
        generationMode: this.form.controls.generationMode.value,
        pattern: this.pattern(),
        randomConstraints: null,
      },
    }

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, payload)
      } else {
        const created = await this.exerciseService.create(payload)
        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) {
          await this.attachmentService.upload(created.id, file)
        }
      }
      this.router.navigate(['/exercises'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise.save_error'),
      })
    }
  }

  editVariation(v: Variation): void {
    this.variationToEdit.set(v)
    this.showVariationForm.set(true)
    this.variationForm.controls.name.setValue(v.name)
    this.variationForm.controls.bpm.setValue(v.bpm)
    this.variationForm.controls.repetitions.setValue((v.payload?.['repetitions'] as number) ?? null)
  }

  archiveVariation(v: Variation): void {
    this.confirmationService.confirm({
      message: this.t.instant('variation.archive_confirm'),
      accept: async () => {
        try {
          await this.variationService.archive(this.exercise()!.id, v.id)
          await this.loadVariations(this.exercise()!.id)
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('variation.archive_error'),
          })
        }
      },
    })
  }

  cancelVariationForm(): void {
    this.showVariationForm.set(false)
    this.variationToEdit.set(null)
    this.variationForm.reset()
  }

  async saveVariation(): Promise<void> {
    if (this.variationForm.invalid) return

    const varPayload = {
      name: this.variationForm.controls.name.value.trim(),
      bpm: this.variationForm.controls.bpm.value ?? null,
      payload: { version: 1, repetitions: this.variationForm.controls.repetitions.value ?? null },
    }

    try {
      const existing = this.variationToEdit()
      if (existing) {
        await this.variationService.update(this.exercise()!.id, existing.id, varPayload)
      } else {
        await this.variationService.create(this.exercise()!.id, varPayload)
      }
      await this.loadVariations(this.exercise()!.id)
      this.cancelVariationForm()
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('variation.save_error'),
      })
    }
  }

  variationStateSeverity(state: VariationState): 'secondary' | 'success' | 'danger' {
    const map: Record<VariationState, 'secondary' | 'success' | 'danger'> = {
      proposed: 'secondary',
      accepted: 'success',
      rejected: 'danger',
    }
    return map[state] ?? 'secondary'
  }

  private fillTypeFields(ex: Exercise): void {
    const p = ex.payload as Record<string, unknown>
    if (!p) return
    if (p['timeSignature']) this.form.controls.timeSignature.setValue(p['timeSignature'] as string)
    if (p['subdivision']) this.form.controls.subdivision.setValue(p['subdivision'] as string)
    if (typeof p['bars'] === 'number') this.form.controls.bars.setValue(p['bars'])
    if (p['generationMode'])
      this.form.controls.generationMode.setValue(p['generationMode'] as string)
    if (Array.isArray(p['pattern'])) this.pattern.set(p['pattern'] as PatternCell[])
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      this.fillTypeFields(ex)
      await this.loadVariations(id)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  private async loadVariations(exerciseId: string): Promise<void> {
    try {
      const vars = await this.variationService.getAll(exerciseId)
      this.variations.set(vars)
    } catch {
      // silently ignore
    }
  }
}
