import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Message } from 'primeng/message'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { Tooltip } from 'primeng/tooltip'
import { AutoComplete } from 'primeng/autocomplete'
import { Checkbox } from 'primeng/checkbox'
import { SelectButton } from 'primeng/selectbutton'
import { OrderList } from 'primeng/orderlist'
import { InputNumber } from 'primeng/inputnumber'
import { FloatLabel } from 'primeng/floatlabel'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { ChordDiagramComponent } from '../../library/chord-diagram.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { ChordService } from '../../../application/chord.service'
import { ChordFingeringService } from '../../../application/chord-fingering.service'
import type { Exercise } from '../../../domain/exercise'
import type { Chord } from '../../../domain/chord'
import type { CagedShapeLetter, ChordFingering } from '../../../domain/chord-fingering'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']

type SequenceType = 'fixed' | 'custom' | 'random'
type AdvanceMode = 'bpm' | 'manual'

@Component({
  selector: 'app-caged-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    Message,
    ConfirmDialog,
    Toast,
    Skeleton,
    Tooltip,
    AutoComplete,
    Checkbox,
    SelectButton,
    OrderList,
    InputNumber,
    FloatLabel,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
    ChordDiagramComponent,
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
      .field,
      .field-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field label,
      .field-group label {
        font-size: var(--text-sm);
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      .no-shapes-notice {
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: flex-start;
        margin-bottom: 8px;
      }
      .shape-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .shape-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        min-width: 140px;
        flex: 0 1 auto;
      }
      .shape-card--disabled {
        opacity: 0.55;
      }
      .shape-card__header {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
      }
      .shape-card__letter {
        font-weight: 700;
        font-size: var(--text-base);
      }
      .shape-card__empty {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar h1 {
          font-size: var(--text-base);
        }
        .shape-card {
          flex: 1 1 100%;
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
            {{ 'exercise.caged.new_title' | translate }}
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
        <p-skeleton height="250px" styleClass="w-full" />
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

        <p-card [header]="'exercise.section.caged' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div class="field">
              <label for="field-chord">{{ 'exercise.caged.chord' | translate }}</label>
              <p-autoComplete
                id="field-chord"
                [suggestions]="chordSearchResults()"
                field="name"
                [ngModel]="selectedChord()"
                [ngModelOptions]="{ standalone: true }"
                (completeMethod)="searchChords($event)"
                (onSelect)="onChordSelected($event)"
                (onClear)="onChordCleared()"
                [placeholder]="'exercise.caged.chord_placeholder' | translate"
                styleClass="w-full"
              >
                <ng-template #item let-chord>{{ chord.name }}</ng-template>
              </p-autoComplete>
            </div>

            @if (!selectedChord()) {
              <p-message severity="info" [text]="'exercise.caged.select_chord_first' | translate" />
            } @else if (fingeringsLoading()) {
              <p-skeleton height="120px" styleClass="w-full" />
            } @else {
              <div class="field-group">
                <label id="shape-grid-label">{{ 'exercise.caged.shapes' | translate }}</label>

                @if (shapeFingeringByLetter().size === 0) {
                  <div class="no-shapes-notice">
                    <p-message
                      severity="warn"
                      [text]="'exercise.caged.no_shapes_at_all' | translate"
                    />
                    <p-button
                      [text]="true"
                      size="small"
                      icon="pi pi-external-link"
                      [label]="'exercise.caged.edit_in_library' | translate"
                      (onClick)="goToChordLibrary()"
                    />
                  </div>
                }

                <div class="shape-grid" id="shape-grid" aria-labelledby="shape-grid-label">
                  @for (letter of CAGED_SHAPE_LETTERS; track letter) {
                    <div
                      class="shape-card"
                      [class.shape-card--disabled]="!shapeFingeringByLetter().has(letter)"
                    >
                      <label class="shape-card__header" [for]="'shape-' + letter">
                        <p-checkbox
                          [binary]="true"
                          [ngModel]="selectedShapes().has(letter)"
                          [ngModelOptions]="{ standalone: true }"
                          [disabled]="!shapeFingeringByLetter().has(letter)"
                          [inputId]="'shape-' + letter"
                          (onChange)="onShapeToggle(letter)"
                        />
                        <span class="shape-card__letter">{{ letter }}</span>
                      </label>

                      @if (!shapeFingeringByLetter().has(letter)) {
                        <span class="shape-card__empty">{{
                          'exercise.caged.no_fingering' | translate
                        }}</span>
                      } @else if (selectedShapes().has(letter)) {
                        <app-chord-diagram
                          [fingeringData]="shapeFingeringByLetter().get(letter)!.fingeringData"
                        />
                      }
                    </div>
                  }
                </div>

                @if (
                  selectedChord() &&
                  shapeFingeringByLetter().size > 0 &&
                  shapeFingeringByLetter().size < 5
                ) {
                  <p-button
                    [text]="true"
                    size="small"
                    icon="pi pi-external-link"
                    [label]="'exercise.caged.edit_in_library' | translate"
                    (onClick)="goToChordLibrary()"
                  />
                }
              </div>

              <div class="field">
                <label>{{ 'exercise.caged.sequence_type' | translate }}</label>
                <p-selectbutton
                  id="field-sequence-type"
                  [options]="sequenceTypeOptions"
                  [ngModel]="sequenceType()"
                  [ngModelOptions]="{ standalone: true }"
                  (onChange)="onSequenceTypeChange($event.value)"
                >
                  <ng-template #item let-opt>{{ opt.label }}</ng-template>
                </p-selectbutton>
              </div>

              @if (sequenceType() === 'custom') {
                <div class="field">
                  <label>{{ 'exercise.caged.custom_order' | translate }}</label>
                  <p-orderlist
                    [value]="customOrder()"
                    (onReorder)="onCustomOrderChange($event.value)"
                  >
                    <ng-template let-letter>{{ letter }}</ng-template>
                  </p-orderlist>
                </div>
              }

              <div class="field">
                <label>{{ 'exercise.caged.advance_mode' | translate }}</label>
                <p-selectbutton
                  id="field-advance-mode"
                  [options]="advanceModeOptions"
                  [ngModel]="advanceMode()"
                  [ngModelOptions]="{ standalone: true }"
                  (onChange)="advanceMode.set($event.value); isTouched.set(true)"
                >
                  <ng-template #item let-opt>{{ opt.label }}</ng-template>
                </p-selectbutton>
              </div>

              @if (advanceMode() === 'bpm') {
                <p-floatlabel>
                  <p-inputnumber
                    id="field-beats-per-shape"
                    [ngModel]="beatsPerShape()"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="beatsPerShape.set($event); isTouched.set(true)"
                    [min]="1"
                    [max]="16"
                  />
                  <label for="field-beats-per-shape">{{
                    'exercise.caged.beats_per_shape' | translate
                  }}</label>
                </p-floatlabel>
              }
            }
          </div>
        </p-card>
      </div>
    }
  `,
})
export class CagedExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly chordService = inject(ChordService)
  private readonly chordFingeringService = inject(ChordFingeringService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly CAGED_SHAPE_LETTERS = CAGED_SHAPE_LETTERS

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  form = new FormGroup({ ...createBaseExerciseFormControls() })

  readonly chordSearchResults = signal<Chord[]>([])
  readonly selectedChord = signal<Chord | null>(null)

  readonly fingeringsLoading = signal(false)
  readonly availableFingerings = signal<ChordFingering[]>([])

  readonly shapeFingeringByLetter = computed<Map<CagedShapeLetter, ChordFingering>>(() => {
    const map = new Map<CagedShapeLetter, ChordFingering>()
    for (const f of this.availableFingerings()) {
      if (f.cagedShape) map.set(f.cagedShape, f)
    }
    return map
  })

  readonly selectedShapes = signal<Set<CagedShapeLetter>>(new Set())
  readonly sequenceType = signal<SequenceType>('fixed')
  readonly customOrder = signal<CagedShapeLetter[]>([])
  readonly advanceMode = signal<AdvanceMode>('bpm')
  readonly beatsPerShape = signal<number>(4)

  // `form.valid` is a plain (non-signal) property read — computed() only
  // tracks *signals* actually read during its last evaluation. Reading
  // selectedChord()/selectedShapes() unconditionally first (before the `&&`
  // short-circuits on form.valid) guarantees they're always tracked; without
  // this, an initial evaluation where form.valid is false would short-circuit
  // before ever reading them, permanently trapping the computed with zero
  // tracked dependencies (it would then never recompute again).
  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly canSave = computed(() => {
    const hasChord = !!this.selectedChord()
    const hasShape = this.selectedShapes().size >= 1
    this.formValue()
    return hasChord && hasShape && this.form.valid
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    const v = this.formValue()
    const hasChord = !!this.selectedChord()
    const hasShape = this.selectedShapes().size >= 1
    if (!this.isTouched()) return []
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty == null)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!v.categoryIds?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!hasChord) items.push({ key: 'validation.caged.chord_required', fieldId: 'field-chord' })
    else if (!hasShape)
      items.push({ key: 'validation.caged.shapes_required', fieldId: 'shape-grid' })
    return items
  })

  readonly firstValidationKey = computed(() => {
    const items = this.pendingValidations()
    return items.length > 0 ? items[0].key : ''
  })

  readonly sequenceTypeOptions = [
    { label: this.t.instant('exercise.caged.sequence_fixed'), value: 'fixed' },
    { label: this.t.instant('exercise.caged.sequence_custom'), value: 'custom' },
    { label: this.t.instant('exercise.caged.sequence_random'), value: 'random' },
  ]

  readonly advanceModeOptions = [
    { label: this.t.instant('exercise.caged.advance_bpm'), value: 'bpm' },
    { label: this.t.instant('exercise.caged.advance_manual'), value: 'manual' },
  ]

  async ngOnInit(): Promise<void> {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      await this.fillFromExercise(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  searchChords(event: { query: string }): void {
    void this.chordService.search(event.query).then((results) => {
      this.chordSearchResults.set(results)
    })
  }

  onChordSelected(event: { value: Chord }): void {
    this.selectedChord.set(event.value)
    this.selectedShapes.set(new Set())
    this.customOrder.set([])
    void this.loadFingerings(event.value.id)
    this.isTouched.set(true)
  }

  onChordCleared(): void {
    this.selectedChord.set(null)
    this.availableFingerings.set([])
    this.selectedShapes.set(new Set())
    this.customOrder.set([])
    this.isTouched.set(true)
  }

  onShapeToggle(letter: CagedShapeLetter): void {
    const newSet = new Set(this.selectedShapes())
    if (newSet.has(letter)) {
      newSet.delete(letter)
      this.customOrder.set(this.customOrder().filter((l) => l !== letter))
    } else {
      newSet.add(letter)
      this.customOrder.set([...this.customOrder(), letter])
    }
    this.selectedShapes.set(newSet)
    this.isTouched.set(true)
  }

  onSequenceTypeChange(value: SequenceType): void {
    this.sequenceType.set(value)
    this.isTouched.set(true)
  }

  onCustomOrderChange(newOrder: CagedShapeLetter[]): void {
    this.customOrder.set(newOrder)
    this.isTouched.set(true)
  }

  goToChordLibrary(): void {
    const chord = this.selectedChord()
    if (chord) void this.router.navigate(['/library/chords', chord.id, 'edit'])
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const payload = {
      version: 1 as const,
      chordId: this.selectedChord()!.id,
      selectedShapes: CAGED_SHAPE_LETTERS.filter((l) => this.selectedShapes().has(l)),
      sequenceType: this.sequenceType(),
      ...(this.sequenceType() === 'custom' ? { customOrder: this.customOrder() } : {}),
      advanceMode: this.advanceMode(),
      ...(this.advanceMode() === 'bpm' ? { beatsPerShape: this.beatsPerShape() } : {}),
    }
    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, {
          ...base,
          type: 'caged' as const,
          payload,
        })
      } else {
        const created = await this.exerciseService.create({
          ...base,
          type: 'caged' as const,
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

  private async fillFromExercise(ex: Exercise): Promise<void> {
    const p = ex.payload as Record<string, unknown> | undefined
    if (!p || typeof p['chordId'] !== 'string' || !p['chordId']) return

    try {
      const chord = await this.chordService.getById(p['chordId'])
      this.selectedChord.set(chord)
      await this.loadFingerings(chord.id)
    } catch {
      return
    }

    const selectedShapes = (p['selectedShapes'] as CagedShapeLetter[] | undefined) ?? []
    this.selectedShapes.set(new Set(selectedShapes))
    this.sequenceType.set((p['sequenceType'] as SequenceType | undefined) ?? 'fixed')
    this.customOrder.set((p['customOrder'] as CagedShapeLetter[] | undefined) ?? selectedShapes)
    this.advanceMode.set((p['advanceMode'] as AdvanceMode | undefined) ?? 'bpm')
    this.beatsPerShape.set((p['beatsPerShape'] as number | undefined) ?? 4)
  }

  private async loadFingerings(chordId: string): Promise<void> {
    this.fingeringsLoading.set(true)
    try {
      const fingerings = await this.chordFingeringService.getAll(chordId)
      this.availableFingerings.set(fingerings)
    } finally {
      this.fingeringsLoading.set(false)
    }
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      await this.fillFromExercise(ex)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
