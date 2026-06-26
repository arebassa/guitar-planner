import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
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
import { Tag } from 'primeng/tag'
import { AutoComplete } from 'primeng/autocomplete'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { StrummingPatternFormComponent } from '../../library/strumming-pattern-form.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { VariationService } from '../../../application/variation.service'
import { StrummingPatternService } from '../../../application/strumming-pattern.service'
import type { Exercise } from '../../../domain/exercise'
import type { Variation, VariationState } from '../../../domain/variation'
import type { StrummingPattern } from '../../../domain/strumming-pattern'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'
import {
  createStrummingPatternFormControls,
  extractStrummingPatternPayload,
} from '../../library/strumming-pattern-form.utils'

@Component({
  selector: 'app-strumming-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Card,
    FloatLabel,
    InputText,
    InputNumber,
    AutoComplete,
    Message,
    Tag,
    ConfirmDialog,
    Toast,
    Skeleton,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
    StrummingPatternFormComponent,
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
      .selected-pattern-summary {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
      }
      .selected-pattern-name {
        font-weight: 600;
        flex: 1;
      }
      .selected-pattern-meta {
        font-size: 0.85rem;
        color: var(--text-color-secondary);
      }
      .inline-pattern-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
      }
      .inline-form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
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
        @for (_ of [1, 2, 3, 4, 5]; track $index) {
          <p-skeleton height="200px" styleClass="w-full" />
        }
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

        <!-- Section 5: Strumming pattern picker -->
        <p-card [header]="'exercise.section.strumming' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div class="field">
              <label>{{ 'library.strumming_pattern.pick' | translate }}</label>

              @if (!selectedPattern() && !creatingNewPattern()) {
                <p-autocomplete
                  id="field-pattern-picker"
                  [suggestions]="patternSearchResults()"
                  field="name"
                  (completeMethod)="searchPatterns($event)"
                  (onSelect)="onPatternSelected($event)"
                  [placeholder]="'library.strumming_pattern.pick_placeholder' | translate"
                  styleClass="w-full"
                >
                  <ng-template #item let-p>{{ p.name }}</ng-template>
                </p-autocomplete>
                <p-button
                  [text]="true"
                  icon="pi pi-plus"
                  [label]="'library.strumming_pattern.create_inline' | translate"
                  (onClick)="creatingNewPattern.set(true)"
                />
              } @else if (selectedPattern() && !creatingNewPattern()) {
                <div class="selected-pattern-summary">
                  <span class="selected-pattern-name">{{ selectedPattern()?.name }}</span>
                  <span class="selected-pattern-meta">
                    {{ selectedPattern()?.timeSignature }} · {{ selectedPattern()?.bars }}
                    {{ 'exercise.strumming.bars' | translate }}
                  </span>
                  <p-button
                    [text]="true"
                    severity="secondary"
                    [label]="'action.change' | translate"
                    (onClick)="clearSelectedPattern()"
                  />
                </div>
              }
            </div>

            @if (creatingNewPattern()) {
              <div class="inline-pattern-form">
                <app-strumming-pattern-form
                  [form]="newPatternForm"
                  (touched)="isTouched.set(true)"
                />
                <div class="inline-form-actions">
                  <p-button
                    [outlined]="true"
                    severity="secondary"
                    [label]="'action.cancel' | translate"
                    (onClick)="cancelNewPattern()"
                  />
                  <p-button
                    [label]="'library.strumming_pattern.save_and_use' | translate"
                    [disabled]="newPatternForm.invalid"
                    (onClick)="saveAndUsePattern()"
                  />
                </div>
              </div>
            }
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
  private readonly bookRefService = inject(BookReferenceService)
  private readonly strummingPatternService = inject(StrummingPatternService)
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
  readonly selectedPattern = signal<StrummingPattern | null>(null)
  readonly patternSearchResults = signal<StrummingPattern[]>([])
  readonly creatingNewPattern = signal(false)

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    strummingPatternId: new FormControl<string | null>(null, { validators: [Validators.required] }),
  })

  newPatternForm = new FormGroup({ ...createStrummingPatternFormControls() })

  variationForm = new FormGroup({
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    bpm: new FormControl<number | null>(null),
    repetitions: new FormControl<number | null>(null),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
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
    if (!v.strummingPatternId) {
      items.push({ key: 'validation.strumming.pattern_required', fieldId: 'field-pattern-picker' })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      await this.fillTypeFields(this.exerciseInput)
      await this.loadVariations(this.exerciseInput.id)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/exercises'])
  }

  searchPatterns(event: { query: string }): void {
    this.strummingPatternService.getAll().then((all) => {
      const q = event.query.toLowerCase()
      this.patternSearchResults.set(q ? all.filter((p) => p.name.toLowerCase().includes(q)) : all)
    })
  }

  onPatternSelected(event: { value: StrummingPattern }): void {
    const pattern = event.value
    this.selectedPattern.set(pattern)
    this.form.controls.strummingPatternId.setValue(pattern.id)
    this.isTouched.set(true)
  }

  clearSelectedPattern(): void {
    this.selectedPattern.set(null)
    this.form.controls.strummingPatternId.setValue(null)
  }

  cancelNewPattern(): void {
    this.creatingNewPattern.set(false)
    this.newPatternForm.reset({
      name: '',
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [],
    })
  }

  async saveAndUsePattern(): Promise<void> {
    if (this.newPatternForm.invalid) return
    const payload = extractStrummingPatternPayload(this.newPatternForm)
    try {
      const pattern = await this.strummingPatternService.create(payload)
      this.selectedPattern.set(pattern)
      this.form.controls.strummingPatternId.setValue(pattern.id)
      this.creatingNewPattern.set(false)
      this.newPatternForm.reset({
        name: '',
        timeSignature: '4/4',
        subdivision: 'sixteenth',
        bars: 1,
        generationMode: 'fixed',
        pattern: [],
      })
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.save_error'),
      })
    }
  }

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const payload = {
      ...extractBaseExercisePayload(this.form),
      type: 'strumming' as const,
      payload: {
        version: 2 as const,
        strummingPatternId: this.form.controls.strummingPatternId.value!,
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
        for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
          await this.bookRefService.create(created.id, ref)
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

  private async fillTypeFields(ex: Exercise): Promise<void> {
    const p = ex.payload as Record<string, unknown>
    if (!p) return
    if (p['version'] === 2 && typeof p['strummingPatternId'] === 'string') {
      const id = p['strummingPatternId'] as string
      this.form.controls.strummingPatternId.setValue(id)
      try {
        const pattern = await this.strummingPatternService.getById(id)
        this.selectedPattern.set(pattern)
      } catch {
        // pattern may have been deleted; leave picker in cleared state
      }
    }
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      await this.fillTypeFields(ex)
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
