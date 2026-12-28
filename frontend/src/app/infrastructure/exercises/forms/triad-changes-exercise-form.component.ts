import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, ReactiveFormsModule } from '@angular/forms'
import { FormGroup } from '@angular/forms'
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
import type { ValidationItem } from '../../shared/validation-summary.component'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../../shared/form-page-shell.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { TriadDrillService } from '../../../application/triad-drill.service'
import { ScaleService } from '../../../application/scale.service'
import type { Exercise } from '../../../domain/exercise'
import type { TriadDrill } from '../../../domain/triad-drill'
import type { Scale } from '../../../domain/scale'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

type TriadLabelMode = 'note' | 'interval'
type TriadViewScope = 'current' | 'sequence'

const LABEL_MODE_OPTIONS: Array<{ value: TriadLabelMode; label: string }> = [
  { value: 'note', label: 'Nota' },
  { value: 'interval', label: 'Intervalo' },
]

const VIEW_SCOPE_OPTIONS: Array<{ value: TriadViewScope; label: string }> = [
  { value: 'current', label: 'Actual' },
  { value: 'sequence', label: 'Secuencia' },
]

import { ConfigOverridesComponent } from '../../shared/config-overrides.component'
import type { Overrides } from '../../../domain/config-overrides'
import { CHORD_DRILL_OVERRIDE_FIELDS } from '../../../domain/tempo-override-fields'
import { toSignal } from '@angular/core/rxjs-interop'

@Component({
  selector: 'app-triad-changes-exercise-form',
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
    FormPageShellComponent,
    FormPageShellContentDirective,
    ExerciseFormBaseFieldsComponent,
    ConfigOverridesComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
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
      .drill-summary {
        margin-top: 12px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 0.875rem;
        color: var(--text-color-secondary);
      }
      .drill-summary__row {
        display: flex;
        gap: 8px;
      }
      .drill-summary__label {
        font-weight: 500;
        min-width: 100px;
        color: var(--text-color-secondary);
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .drill-summary__value {
        color: var(--text-color);
      }
      .drill-actions {
        display: flex;
        gap: 8px;
        margin-top: 4px;
        flex-wrap: wrap;
      }
      .segmented {
        display: flex;
        gap: 0;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        overflow: hidden;
        width: fit-content;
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
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-form-page-shell
      [titleText]="isEditMode() ? (exercise()?.name ?? null) : null"
      titleKey="exercise.triad_changes.new_title"
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="exercise.load_error"
      contentWidth="fluid"
      [showSaveButton]="true"
      [canSave]="canSave()"
      [saveTooltip]="pendingValidations()[0]?.key | translate"
      [validationItems]="pendingValidations()"
      (back)="navigateBack()"
      (save)="onSave()"
    >
      <ng-template formPageShellContent>
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <p-card [header]="'exercise.triad_changes.section_config' | translate">
          <div class="field">
            <label for="drill-select">{{ 'exercise.triad_changes.drill_label' | translate }}</label>

            @if (drillsLoading()) {
              <p-skeleton height="40px" />
            } @else {
              <p-select
                id="drill-select"
                [options]="availableDrills()"
                [(ngModel)]="selectedDrillId"
                optionLabel="name"
                optionValue="id"
                [filter]="true"
                filterBy="name"
                [placeholder]="'exercise.triad_changes.drill_placeholder' | translate"
                [showClear]="true"
                styleClass="w-full"
                (onChange)="isTouched.set(true)"
              />
            }

            <div class="drill-actions">
              <p-button
                [text]="true"
                size="small"
                icon="pi pi-plus"
                [label]="'exercise.triad_changes.new_drill' | translate"
                (onClick)="goToNewDrill()"
              />
              @if (selectedDrillId) {
                <p-button
                  [text]="true"
                  size="small"
                  icon="pi pi-external-link"
                  [label]="'exercise.triad_changes.edit_drill' | translate"
                  (onClick)="goToEditDrill()"
                />
              }
            </div>

            @if (selectedDrill(); as drill) {
              <div class="drill-summary">
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.triad_changes.scale' | translate
                  }}</span>
                  <span class="drill-summary__value">{{
                    scaleNameById().get(drill.scaleId) ?? drill.scaleId
                  }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.triad_changes.degrees' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ drill.selectedDegrees.length }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.triad_changes.string_sets' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ stringSetLabels(drill) }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.triad_changes.inversion_mode' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ inversionModeLabel(drill) }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.triad_changes.advance_mode' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ advanceModeLabel(drill) }}</span>
                </div>
              </div>
            }

            @if (isTouched() && !selectedDrillId) {
              <p-message
                severity="error"
                [text]="'exercise.triad_changes.drill_required' | translate"
              />
            }
          </div>

          <div class="field" style="margin-top: 16px">
            <label>{{ 'exercise.triad_changes.label_mode' | translate }}</label>
            <div class="segmented">
              @for (opt of labelModeOptions; track opt.value) {
                <button
                  class="seg-btn"
                  [class.active]="labelMode === opt.value"
                  (click)="labelMode = opt.value; isTouched.set(true)"
                >
                  {{ opt.label }}
                </button>
              }
            </div>
          </div>

          <div class="field" style="margin-top: 16px">
            <label>{{ 'exercise.triad_changes.view_scope' | translate }}</label>
            <div class="segmented">
              @for (opt of viewScopeOptions; track opt.value) {
                <button
                  class="seg-btn"
                  [class.active]="viewScope === opt.value"
                  (click)="viewScope = opt.value; isTouched.set(true)"
                >
                  {{ opt.label }}
                </button>
              }
            </div>
          </div>
        </p-card>

        @if (selectedDrill(); as drill) {
          <app-config-overrides
            [fields]="overrideFields"
            [inherited]="$any(drill)"
            [value]="overrides()"
            (valueChange)="onOverridesChange($event)"
          />
        }
      </ng-template>
    </app-form-page-shell>
  `,
})
export class TriadChangesExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly drillService = inject(TriadDrillService)
  private readonly scaleService = inject(ScaleService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly drillsLoading = signal(true)
  readonly availableDrills = signal<TriadDrill[]>([])
  readonly availableScales = signal<Scale[]>([])

  private readonly selectedDrillIdSignal = signal<string | null>(null)
  get selectedDrillId(): string | null {
    return this.selectedDrillIdSignal()
  }
  set selectedDrillId(value: string | null) {
    this.selectedDrillIdSignal.set(value)
  }
  labelMode: TriadLabelMode = 'note'
  viewScope: TriadViewScope = 'current'
  readonly labelModeOptions = LABEL_MODE_OPTIONS
  readonly viewScopeOptions = VIEW_SCOPE_OPTIONS

  selectedDrill(): TriadDrill | null {
    return this.availableDrills().find((d) => d.id === this.selectedDrillId) ?? null
  }

  readonly scaleNameById = computed<Map<string, string>>(
    () => new Map(this.availableScales().map((s) => [s.id, s.name])),
  )

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
  })

  /** `form.invalid` is not a signal: the computed()s below read this to be
   *  recalculated when the form changes (issue #650). */
  private readonly formValue = toSignal(this.form.valueChanges)

  readonly canSave = computed(() => {
    this.formValue()
    if (this.form.invalid) return false
    if (!this.selectedDrillId) return false
    return true
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    this.formValue()
    if (!this.isTouched()) return []
    const v = this.form.getRawValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty === null || v.difficulty === undefined)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!v.categoryIds?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!this.selectedDrillId)
      items.push({ key: 'exercise.triad_changes.drill_required', fieldId: 'drill-select' })
    return items
  })

  readonly overrides = signal<Overrides>({})
  readonly overrideFields = CHORD_DRILL_OVERRIDE_FIELDS

  onOverridesChange(overrides: Overrides): void {
    this.overrides.set(overrides)
    this.isTouched.set(true)
  }

  private overridesEntry(): { overrides?: Overrides } {
    const overrides = this.overrides()
    return Object.keys(overrides).length > 0 ? { overrides } : {}
  }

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

  stringSetLabels(drill: TriadDrill): string {
    return drill.stringSets
      .map((s) => this.t.instant('library.triad_shape.string_set.' + s))
      .join(' · ')
  }

  inversionModeLabel(drill: TriadDrill): string {
    const base = this.t.instant('library.triad_drill.inversion_mode.' + drill.inversionMode)
    if (drill.inversionMode === 'fixed' && drill.inversion) {
      return `${base} (${this.t.instant('library.triad_shape.inversion.' + drill.inversion)})`
    }
    return base
  }

  advanceModeLabel(drill: TriadDrill): string {
    if (drill.advanceMode === 'bpm') {
      return `${this.t.instant('library.triad_drill.field.advance_bpm')} — ${drill.beatsPerChord} ${this.t.instant('exercise.triad_changes.beats_per_chord_label')}`
    }
    return this.t.instant('library.triad_drill.field.advance_manual')
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  goToNewDrill(): void {
    void this.router.navigate(['/library/triad-drills/new'])
  }

  goToEditDrill(): void {
    if (this.selectedDrillId) {
      void this.router.navigate(['/library/triad-drills', this.selectedDrillId, 'edit'])
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const payload = {
      version: 1,
      triadDrillId: this.selectedDrillId!,
      labelMode: this.labelMode,
      viewScope: this.viewScope,
      ...this.overridesEntry(),
    }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'triad_changes' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'triad_changes' as const,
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
    if (p && typeof p['triadDrillId'] === 'string') {
      this.selectedDrillId = p['triadDrillId']
    }
    if (p && (p['labelMode'] === 'note' || p['labelMode'] === 'interval')) {
      this.labelMode = p['labelMode']
    }
    if (p && (p['viewScope'] === 'current' || p['viewScope'] === 'sequence')) {
      this.viewScope = p['viewScope']
    }
    this.overrides.set((p?.['overrides'] as Overrides | undefined) ?? {})
  }

  private async loadDrills(): Promise<void> {
    this.drillsLoading.set(true)
    try {
      const [drills, scales] = await Promise.all([
        this.drillService.getAll(),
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
