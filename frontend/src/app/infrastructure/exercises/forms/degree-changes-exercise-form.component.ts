import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, ReactiveFormsModule, FormGroup } from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Select } from 'primeng/select'
import { Message } from 'primeng/message'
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
import { DegreesDrillService } from '../../../application/degrees-drill.service'
import { ScaleService } from '../../../application/scale.service'
import type { Exercise } from '../../../domain/exercise'
import type { DegreesDrill } from '../../../domain/degrees-drill'
import type { Scale } from '../../../domain/scale'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

@Component({
  selector: 'app-degree-changes-exercise-form',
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
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field label {
        font-size: var(--text-sm);
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .drill-actions {
        display: flex;
        gap: 8px;
        margin-top: 4px;
        flex-wrap: wrap;
      }
      .drill-summary {
        margin-top: 12px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .drill-summary__row {
        display: flex;
        gap: 8px;
        font-size: var(--text-sm);
      }
      .drill-summary__label {
        font-weight: 500;
        min-width: 140px;
        color: var(--text-color-secondary);
        font-size: var(--text-xs);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        flex-shrink: 0;
      }
      .drill-summary__value {
        color: var(--text-color);
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar h1 {
          font-size: var(--text-base);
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
            {{ 'exercise.degree_changes.new_title' | translate }}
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

        <p-card [header]="'exercise.degree_changes.section_config' | translate">
          <div class="field">
            <label for="drill-select">{{
              'exercise.degree_changes.drill_label' | translate
            }}</label>

            @if (drillsLoading()) {
              <p-skeleton height="40px" />
            } @else {
              <p-select
                id="drill-select"
                [options]="availableDrills()"
                [ngModel]="selectedDrillId()"
                (ngModelChange)="onDrillChange($event)"
                optionLabel="name"
                optionValue="id"
                [filter]="true"
                filterBy="name"
                [placeholder]="'exercise.degree_changes.drill_placeholder' | translate"
                [showClear]="true"
                styleClass="w-full"
              />
            }

            <div class="drill-actions">
              <p-button
                [text]="true"
                size="small"
                icon="pi pi-plus"
                [label]="'exercise.degree_changes.new_drill' | translate"
                (onClick)="goToNewDrill()"
              />
              @if (selectedDrillId()) {
                <p-button
                  [text]="true"
                  size="small"
                  icon="pi pi-external-link"
                  [label]="'exercise.degree_changes.edit_drill' | translate"
                  (onClick)="goToEditDrill()"
                />
              }
            </div>

            @if (selectedDrill(); as drill) {
              <div class="drill-summary">
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.degree_changes.summary.scale' | translate
                  }}</span>
                  <span class="drill-summary__value">{{
                    scaleNameById().get(drill.scaleId) ?? drill.scaleId
                  }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.degree_changes.summary.degrees' | translate
                  }}</span>
                  <span class="drill-summary__value"
                    >{{ drill.selectedDegrees.length }}
                    {{ 'exercise.degree_changes.summary.degrees_count' | translate }}</span
                  >
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.degree_changes.summary.sequence_length' | translate
                  }}</span>
                  <span class="drill-summary__value"
                    >{{ drill.sequenceLength }}
                    {{ 'exercise.degree_changes.summary.chords' | translate }}</span
                  >
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.degree_changes.summary.advance_mode' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ advanceModeLabel(drill) }}</span>
                </div>
                @if (drill.advanceMode === 'bpm') {
                  <div class="drill-summary__row">
                    <span class="drill-summary__label">{{
                      'exercise.degree_changes.summary.beats_per_chord' | translate
                    }}</span>
                    <span class="drill-summary__value"
                      >{{ drill.beatsPerChord }}
                      {{ 'exercise.degree_changes.summary.beats' | translate }}</span
                    >
                  </div>
                }
              </div>
            }

            @if (isTouched() && !selectedDrillId()) {
              <p-message
                severity="error"
                [text]="'validation.degrees_drill.drill_required' | translate"
              />
            }
          </div>
        </p-card>
      </div>
    }
  `,
})
export class DegreeChangesExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly degreesDrillService = inject(DegreesDrillService)
  private readonly scaleService = inject(ScaleService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly drillsLoading = signal(true)
  readonly availableDrills = signal<DegreesDrill[]>([])
  readonly availableScales = signal<Scale[]>([])

  readonly selectedDrillId = signal<string | null>(null)

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly selectedDrill = computed<DegreesDrill | null>(
    () => this.availableDrills().find((d) => d.id === this.selectedDrillId()) ?? null,
  )

  readonly scaleNameById = computed<Map<string, string>>(
    () => new Map(this.availableScales().map((s) => [s.id, s.name])),
  )

  readonly canSave = computed(() => {
    this.formValue()
    return this.form.valid && !!this.selectedDrillId()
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
    if (!this.selectedDrillId())
      items.push({ key: 'validation.degrees_drill.drill_required', fieldId: 'drill-select' })
    return items
  })

  readonly firstValidationKey = computed(() => {
    const items = this.pendingValidations()
    return items.length > 0 ? items[0].key : ''
  })

  async ngOnInit(): Promise<void> {
    void this.loadDrills()

    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillFromExercise(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  onDrillChange(id: string | null): void {
    this.selectedDrillId.set(id)
    this.isTouched.set(true)
  }

  advanceModeLabel(drill: DegreesDrill): string {
    return this.t.instant(`library.degrees_drill.advance.${drill.advanceMode}`)
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  goToNewDrill(): void {
    void this.router.navigate(['/library/degrees-drills/new'])
  }

  goToEditDrill(): void {
    const id = this.selectedDrillId()
    if (id) {
      void this.router.navigate(['/library/degrees-drills', id, 'edit'])
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const payload = { version: 1, degreesDrillId: this.selectedDrillId()! }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'degree_changes' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'degree_changes' as const,
          payload,
        })
        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) {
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
    if (p && typeof p['degreesDrillId'] === 'string') {
      this.selectedDrillId.set(p['degreesDrillId'])
    }
  }

  private async loadDrills(): Promise<void> {
    this.drillsLoading.set(true)
    try {
      const [drills, scales] = await Promise.all([
        this.degreesDrillService.getAll(),
        this.scaleService.getAll(),
      ])
      this.availableDrills.set(drills)
      this.availableScales.set(scales)
    } finally {
      this.drillsLoading.set(false)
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
