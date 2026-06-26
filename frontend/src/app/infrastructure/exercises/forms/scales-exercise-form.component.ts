import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, ReactiveFormsModule, FormGroup } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Select } from 'primeng/select'
import { Message } from 'primeng/message'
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
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { ScaleService } from '../../../application/scale.service'
import type { Exercise } from '../../../domain/exercise'
import type { Scale, ScaleDisplayMode, ScaleDirection } from '../../../domain/scale'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

const DISPLAY_MODE_OPTIONS: Array<{ value: ScaleDisplayMode; label: string }> = [
  { value: 'empty', label: 'Solo posición' },
  { value: 'note', label: 'Nota' },
  { value: 'interval', label: 'Intervalo' },
  { value: 'finger', label: 'Dedo' },
]

const DIRECTION_OPTIONS: Array<{ value: ScaleDirection; label: string }> = [
  { value: 'ascending', label: 'Ascendente' },
  { value: 'descending', label: 'Descendente' },
  { value: 'both', label: 'Ambas' },
]

@Component({
  selector: 'app-scales-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    Select,
    Message,
    ConfirmDialog,
    Toast,
    Skeleton,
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
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .scale-summary {
        margin-top: 8px;
        padding: 10px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        font-size: 0.875rem;
      }
      .scale-summary__name {
        font-weight: 600;
        margin-bottom: 4px;
      }
      .scale-summary__meta {
        color: var(--text-color-secondary);
        font-size: 0.8rem;
      }
      .create-link {
        font-size: 0.82rem;
        color: var(--primary-color);
        text-decoration: none;
      }
      .create-link:hover {
        text-decoration: underline;
      }
      .segmented {
        display: flex;
        gap: 0;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        overflow: hidden;
      }
      .seg-btn {
        flex: 1;
        padding: 6px 12px;
        font-size: 0.82rem;
        cursor: pointer;
        background: transparent;
        border: none;
        border-right: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
        transition: all 0.15s;
      }
      .seg-btn:last-child {
        border-right: none;
      }
      .seg-btn.active {
        background: var(--primary-color);
        color: #0f172a;
        font-weight: 600;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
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
            {{ 'exercise.scales.new_title' | translate }}
          }
        </h1>
        @if (loading()) {
          <p-skeleton width="80px" height="36px" />
        } @else {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="!canSave()"
            (onClick)="onSave()"
          />
        }
      </div>
      @if (isTouched() && !canSave()) {
        <div style="padding: 0 24px 12px">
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

        <p-card [header]="'exercise.scales.section_config' | translate">
          <div class="field">
            <label for="scale-select">{{ 'exercise.scales.scale_label' | translate }}</label>

            @if (scalesLoading()) {
              <p-skeleton height="40px" />
            } @else {
              <p-select
                id="scale-select"
                [options]="availableScales()"
                [(ngModel)]="selectedScaleId"
                optionLabel="name"
                optionValue="id"
                [filter]="true"
                filterBy="name"
                [placeholder]="'exercise.scales.scale_placeholder' | translate"
                [showClear]="true"
                styleClass="w-full"
                (onChange)="onScaleChange(); isTouched.set(true)"
              />
            }

            <a class="create-link" href="/library/scales/new" target="_blank">
              {{ 'exercise.scales.create_scale' | translate }} →
            </a>

            @if (selectedScale()) {
              <div class="scale-summary">
                <div class="scale-summary__name">{{ selectedScale()!.name }}</div>
                <div class="scale-summary__meta">
                  {{ selectedScale()!.fingerings.length }}
                  {{ 'library.scale.fingerings_count' | translate }}
                </div>
              </div>
            }

            @if (isTouched() && !selectedScaleId) {
              <p-message severity="error" [text]="'exercise.scales.scale_required' | translate" />
            }
          </div>

          @if (selectedScale()) {
            <div class="field" style="margin-top: 16px">
              <label>{{ 'exercise.scales.fingering_label' | translate }}</label>
              <p-select
                [options]="fingeringOptions()"
                [(ngModel)]="selectedFingerId"
                optionLabel="label"
                optionValue="value"
                styleClass="w-full"
                (onChange)="isTouched.set(true)"
              />
            </div>

            <div class="field" style="margin-top: 16px">
              <label>{{ 'exercise.scales.display_mode' | translate }}</label>
              <div class="segmented">
                @for (opt of displayModeOptions; track opt.value) {
                  <button
                    class="seg-btn"
                    [class.active]="displayMode === opt.value"
                    (click)="displayMode = opt.value; isTouched.set(true)"
                  >
                    {{ opt.label }}
                  </button>
                }
              </div>
            </div>

            <div class="field" style="margin-top: 16px">
              <label>{{ 'exercise.scales.direction' | translate }}</label>
              <div class="segmented">
                @for (opt of directionOptions; track opt.value) {
                  <button
                    class="seg-btn"
                    [class.active]="direction === opt.value"
                    (click)="direction = opt.value; isTouched.set(true)"
                  >
                    {{ opt.label }}
                  </button>
                }
              </div>
            </div>
          }
        </p-card>
      </div>
    }
  `,
})
export class ScalesExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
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
  readonly availableScales = signal<Scale[]>([])

  selectedScaleId: string | null = null
  selectedFingerId: string | null = null
  displayMode: ScaleDisplayMode = 'note'
  direction: ScaleDirection = 'both'

  readonly selectedScale = computed<Scale | null>(
    () => this.availableScales().find((s) => s.id === this.selectedScaleId) ?? null,
  )

  readonly fingeringOptions = computed(() => {
    const s = this.selectedScale()
    if (!s) return []
    return [
      { label: 'Todas las posiciones', value: null as string | null },
      ...s.fingerings.map((f) => ({ label: f.label, value: f.id as string | null })),
    ]
  })

  readonly displayModeOptions = DISPLAY_MODE_OPTIONS
  readonly directionOptions = DIRECTION_OPTIONS

  form = new FormGroup({ ...createBaseExerciseFormControls() })

  readonly canSave = computed(() => {
    if (this.form.invalid) return false
    if (!this.selectedScaleId) return false
    return true
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const v = this.form.getRawValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty === null || v.difficulty === undefined)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!v.categoryIds?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!this.selectedScaleId)
      items.push({ key: 'exercise.scales.scale_required', fieldId: 'scale-select' })
    return items
  })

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

  onScaleChange(): void {
    this.selectedFingerId = null
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const payload = {
      version: 1,
      scaleId: this.selectedScaleId!,
      scaleFingerId: this.selectedFingerId,
      displayMode: this.displayMode,
      direction: this.direction,
    }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'scales' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'scales' as const,
          payload,
        })
        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) await this.attachmentService.upload(created.id, file)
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
    if (p) {
      if (typeof p['scaleId'] === 'string') this.selectedScaleId = p['scaleId']
      if (typeof p['scaleFingerId'] === 'string' || p['scaleFingerId'] === null) {
        this.selectedFingerId = p['scaleFingerId'] as string | null
      }
      if (p['displayMode']) this.displayMode = p['displayMode'] as ScaleDisplayMode
      if (p['direction']) this.direction = p['direction'] as ScaleDirection
    }
  }

  private async loadScales(): Promise<void> {
    this.scalesLoading.set(true)
    try {
      this.availableScales.set(await this.scaleService.getAll())
    } finally {
      this.scalesLoading.set(false)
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
