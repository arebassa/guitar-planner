import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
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
import { ChordProgressionFormComponent } from '../../library/chord-progression-form.component'
import { AttachmentService } from '../../../application/attachment.service'
import { ExerciseService } from '../../../application/exercise.service'
import { ChordProgressionService } from '../../../application/chord-progression.service'
import type { Exercise } from '../../../domain/exercise'
import type { ChordProgression } from '../../../domain/chord-progression'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'
import { createChordProgressionFormControls } from '../../library/chord-progression-form.utils'

@Component({
  selector: 'app-chord-progression-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Card,
    Message,
    Tag,
    AutoComplete,
    ConfirmDialog,
    Toast,
    Skeleton,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
    ChordProgressionFormComponent,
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
      .selected-progression-summary {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
      }
      .selected-progression-name {
        font-weight: 600;
        flex: 1;
      }
      .inline-progression-form {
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
            {{ 'exercise.type_chord_progression' | translate }}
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

        <!-- Section 5: Chord Progression picker -->
        <p-card [header]="'exercise.type_chord_progression' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div class="field">
              <label>{{ 'library.chord_progression.title' | translate }}</label>

              @if (!selectedProgression() && !creatingNewProgression()) {
                <p-autocomplete
                  id="field-progression-picker"
                  [suggestions]="progressionSearchResults()"
                  field="name"
                  (completeMethod)="searchProgressions($event)"
                  (onSelect)="onProgressionSelected($event)"
                  [placeholder]="'library.chord_progression.new' | translate"
                  styleClass="w-full"
                >
                  <ng-template #item let-p>{{ p.name }}</ng-template>
                </p-autocomplete>
                <p-button
                  [text]="true"
                  icon="pi pi-plus"
                  [label]="'library.chord_progression.new' | translate"
                  (onClick)="creatingNewProgression.set(true)"
                />
              } @else if (selectedProgression() && !creatingNewProgression()) {
                <div class="selected-progression-summary">
                  <span class="selected-progression-name">{{ selectedProgression()?.name }}</span>
                  <p-button
                    [text]="true"
                    severity="secondary"
                    [label]="'action.change' | translate"
                    (onClick)="clearSelectedProgression()"
                  />
                </div>
              }
            </div>

            @if (creatingNewProgression()) {
              <div class="inline-progression-form">
                <app-chord-progression-form
                  [form]="newProgressionForm"
                  (touched)="isTouched.set(true)"
                />
                <div class="inline-form-actions">
                  <p-button
                    [outlined]="true"
                    severity="secondary"
                    [label]="'action.cancel' | translate"
                    (onClick)="cancelNewProgression()"
                  />
                  <p-button
                    [label]="'library.strumming_pattern.save_and_use' | translate"
                    [disabled]="newProgressionForm.invalid"
                    (onClick)="saveAndUseProgression()"
                  />
                </div>
              </div>
            }
          </div>
        </p-card>
      </div>
    }
  `,
})
export class ChordProgressionExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly chordProgressionService = inject(ChordProgressionService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly selectedProgression = signal<ChordProgression | null>(null)
  readonly progressionSearchResults = signal<ChordProgression[]>([])
  readonly creatingNewProgression = signal(false)

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    chordProgressionId: new FormControl<string | null>(null, {
      validators: [Validators.required],
    }),
  })

  newProgressionForm = new FormGroup({ ...createChordProgressionFormControls() })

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
    if (!v.chordProgressionId) {
      items.push({
        key: 'validation.chord_progression.select_required',
        fieldId: 'field-progression-picker',
      })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      await this.fillTypeFields(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/exercises'])
  }

  searchProgressions(event: { query: string }): void {
    this.chordProgressionService.getAll().then((all) => {
      const q = event.query.toLowerCase()
      this.progressionSearchResults.set(
        q ? all.filter((p) => p.name.toLowerCase().includes(q)) : all,
      )
    })
  }

  onProgressionSelected(event: { value: ChordProgression }): void {
    const progression = event.value
    this.selectedProgression.set(progression)
    this.form.controls.chordProgressionId.setValue(progression.id)
    this.isTouched.set(true)
  }

  clearSelectedProgression(): void {
    this.selectedProgression.set(null)
    this.form.controls.chordProgressionId.setValue(null)
  }

  cancelNewProgression(): void {
    this.creatingNewProgression.set(false)
    this.newProgressionForm.reset({ name: '', chords: [], key: null })
  }

  async saveAndUseProgression(): Promise<void> {
    if (this.newProgressionForm.invalid) return
    const name = this.newProgressionForm.controls.name.value.trim()
    const chords = this.newProgressionForm.controls.chords.value
    const key = this.newProgressionForm.controls.key.value?.trim() || null
    try {
      const prog = await this.chordProgressionService.create({ name, chords, key })
      this.selectedProgression.set(prog)
      this.form.controls.chordProgressionId.setValue(prog.id)
      this.creatingNewProgression.set(false)
      this.newProgressionForm.reset({ name: '', chords: [], key: null })
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord_progression.save_error'),
      })
    }
  }

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const payload = {
      ...extractBaseExercisePayload(this.form),
      type: 'chord_progression' as const,
      payload: {
        version: 1 as const,
        chordProgressionId: this.form.controls.chordProgressionId.value!,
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

  private async fillTypeFields(ex: Exercise): Promise<void> {
    const p = ex.payload as Record<string, unknown>
    if (!p) return
    if (typeof p['chordProgressionId'] === 'string') {
      const id = p['chordProgressionId'] as string
      this.form.controls.chordProgressionId.setValue(id)
      try {
        const prog = await this.chordProgressionService.getById(id)
        this.selectedProgression.set(prog)
      } catch {
        // progression may have been deleted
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
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
