import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, ReactiveFormsModule } from '@angular/forms'
import { FormControl, FormGroup } from '@angular/forms'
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
import { FretboardDrillService } from '../../../application/fretboard-drill.service'
import type { Exercise } from '../../../domain/exercise'
import type { FretboardDrill } from '../../../domain/fretboard-drill'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'
import { ConfigOverridesComponent } from '../../shared/config-overrides.component'
import { FretboardZoneEditorComponent } from '../../shared/fretboard-zone-editor.component'
import { overridesConflict, type Overrides } from '../../../domain/config-overrides'
import { FRETBOARD_NOTES_OVERRIDE_FIELDS } from '../../../domain/fretboard-notes-override-fields'

const TIMER_LABELS: Record<string, string> = {
  free: 'Libre',
  countdown: 'Cuenta atrás',
  beat_pulse: 'Pulso automático',
}
const ANSWER_LABELS: Record<string, string> = {
  pool_only: 'Solo las del ejercicio',
  all_chromatic: 'Las 12 notas',
  multiple_choice: 'Opciones múltiples',
}

@Component({
  selector: 'app-fretboard-notes-exercise-form',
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
    FretboardZoneEditorComponent,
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
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-form-page-shell
      [titleText]="isEditMode() ? (exercise()?.name ?? null) : null"
      titleKey="exercise.fretboard_notes.new_title"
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

        <p-card [header]="'exercise.fretboard_notes.section_config' | translate">
          <div class="field">
            <label for="drill-select">{{
              'exercise.fretboard_notes.drill_label' | translate
            }}</label>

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
                [placeholder]="'exercise.fretboard_notes.drill_placeholder' | translate"
                [showClear]="true"
                styleClass="w-full"
                (onChange)="onDrillChange()"
              />
            }

            <div class="drill-actions">
              <p-button
                [text]="true"
                size="small"
                icon="pi pi-plus"
                [label]="'exercise.fretboard_notes.new_drill' | translate"
                (onClick)="goToNewDrill()"
              />
              @if (selectedDrillId) {
                <p-button
                  [text]="true"
                  size="small"
                  icon="pi pi-external-link"
                  [label]="'exercise.fretboard_notes.edit_drill' | translate"
                  (onClick)="goToEditDrill()"
                />
              }
            </div>

            @if (selectedDrill()) {
              <div class="drill-summary">
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.fretboard_notes.fret_window' | translate
                  }}</span>
                  <span class="drill-summary__value"
                    >{{ selectedDrill()!.fretFrom }}–{{ selectedDrill()!.fretTo }}</span
                  >
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.fretboard_notes.strings' | translate
                  }}</span>
                  <span class="drill-summary__value">{{
                    selectedDrill()!.strings.join(' · ')
                  }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.fretboard_notes.allowed_notes' | translate
                  }}</span>
                  <span class="drill-summary__value">{{
                    selectedDrill()!.allowedNotes.join(', ')
                  }}</span>
                </div>
                <div class="drill-summary__row">
                  <span class="drill-summary__label">{{
                    'exercise.fretboard_notes.timer_mode' | translate
                  }}</span>
                  <span class="drill-summary__value">{{ timerLabel(selectedDrill()!) }}</span>
                </div>
              </div>
            }

            @if (isTouched() && !selectedDrillId) {
              <p-message
                severity="error"
                [text]="'exercise.fretboard_notes.drill_required' | translate"
              />
            }
          </div>
        </p-card>

        @if (selectedDrill(); as drill) {
          <app-fretboard-zone-editor
            [drillId]="drill.id"
            [value]="overrides()"
            (valueChange)="onOverridesChange($event)"
            (validChange)="zoneValid.set($event)"
          />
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
export class FretboardNotesExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly drillService = inject(FretboardDrillService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly drillsLoading = signal(true)
  readonly availableDrills = signal<FretboardDrill[]>([])

  selectedDrillId: string | null = null

  readonly overrides = signal<Overrides>({})
  readonly overrideFields = FRETBOARD_NOTES_OVERRIDE_FIELDS
  /** Whether the API can turn the current settings into positions. */
  readonly zoneValid = signal(true)

  /** A method, not a computed(): `selectedDrillId` is not a signal. */
  selectedDrill(): FretboardDrill | null {
    return this.availableDrills().find((d) => d.id === this.selectedDrillId) ?? null
  }

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
  })

  canSave(): boolean {
    return !this.form.invalid && !!this.selectedDrillId && !this.conflict() && this.zoneValid()
  }

  pendingValidations(): ValidationItem[] {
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
      items.push({ key: 'exercise.fretboard_notes.drill_required', fieldId: 'drill-select' })
    const conflict = this.conflict()
    if (conflict) items.push({ key: conflict, fieldId: 'drill-select' })
    return items
  }

  onDrillChange(): void {
    this.isTouched.set(true)
  }

  onOverridesChange(overrides: Overrides): void {
    this.overrides.set(overrides)
    this.isTouched.set(true)
  }

  private conflict(): string | null {
    const drill = this.selectedDrill()
    return drill ? overridesConflict({ ...drill }, this.overrides()) : null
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

  timerLabel(drill: FretboardDrill): string {
    const t = drill.timer as { mode: string; seconds?: number; bpm?: number }
    if (t.mode === 'countdown') return `${TIMER_LABELS['countdown']} — ${t.seconds} s`
    if (t.mode === 'beat_pulse') return `${TIMER_LABELS['beat_pulse']} — ${t.bpm} bpm`
    return TIMER_LABELS['free']
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  goToNewDrill(): void {
    void this.router.navigate(['/library/fretboard-drills/new'])
  }

  goToEditDrill(): void {
    if (this.selectedDrillId) {
      void this.router.navigate(['/library/fretboard-drills', this.selectedDrillId, 'edit'])
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const overrides = this.overrides()
    const payload = {
      version: 1,
      fretboardDrillId: this.selectedDrillId!,
      ...(Object.keys(overrides).length > 0 && { overrides }),
    }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'fretboard_notes' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'fretboard_notes' as const,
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
    if (p && typeof p['fretboardDrillId'] === 'string') {
      this.selectedDrillId = p['fretboardDrillId']
    }
    this.overrides.set((p?.['overrides'] as Overrides | undefined) ?? {})
  }

  private async loadDrills(): Promise<void> {
    this.drillsLoading.set(true)
    try {
      this.availableDrills.set(await this.drillService.getAll())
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
