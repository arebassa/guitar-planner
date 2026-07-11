import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { SelectButton } from 'primeng/selectbutton'
import { InputNumber } from 'primeng/inputnumber'
import { Message } from 'primeng/message'
import { Tag } from 'primeng/tag'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { AutoComplete } from 'primeng/autocomplete'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { ChordProgressionFormComponent } from '../../library/chord-progression-form.component'
import { ChordFingeringCardComponent } from '../../library/chord-fingering-card.component'
import { ChordSequenceEditorComponent } from '../../library/chord-sequence-editor.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { VariationService } from '../../../application/variation.service'
import { ChordService } from '../../../application/chord.service'
import { ChordProgressionService } from '../../../application/chord-progression.service'
import type { Exercise } from '../../../domain/exercise'
import type { Variation, VariationState } from '../../../domain/variation'
import type { Chord } from '../../../domain/chord'
import type { ChordProgression, ChordRef } from '../../../domain/chord-progression'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'
import {
  createChordProgressionFormControls,
  extractChordProgressionPayload,
} from '../../library/chord-progression-form.utils'

@Component({
  selector: 'app-chord-changes-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    FloatLabel,
    InputText,
    SelectButton,
    InputNumber,
    Message,
    Tag,
    ConfirmDialog,
    Toast,
    Skeleton,
    AutoComplete,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
    ChordProgressionFormComponent,
    ChordFingeringCardComponent,
    ChordSequenceEditorComponent,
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
      .field-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .field-group label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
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
      .chord-library-actions {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
        margin-top: 4px;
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
      .form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      .chord-pool-list {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 8px;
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
            {{ 'exercise.chord_changes.new_title' | translate }}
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

        <!-- Section 5: Chord Changes -->
        <p-card [header]="'exercise.section.chord_changes' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div class="field">
              <label
                >{{ 'exercise.generation.fixed' | translate }} /
                {{ 'exercise.generation.random' | translate }}</label
              >
              <p-selectbutton
                id="field-generation-mode"
                [options]="generationModeOptions"
                [formControl]="form.controls.generationMode"
                (onChange)="onGenerationModeChange($event.value)"
              >
                <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
              </p-selectbutton>
            </div>

            <div class="field-group">
              <label [attr.for]="activeChordsFieldId()">{{
                activeChordsLabelKey() | translate
              }}</label>

              <div class="chord-library-actions">
                <p-button
                  [text]="true"
                  icon="pi pi-download"
                  [label]="'library.chord_progression.load_from' | translate"
                  (onClick)="openProgressionPicker()"
                />
                @if (canSaveAsProgression()) {
                  <p-button
                    [text]="true"
                    icon="pi pi-save"
                    [label]="'library.chord_progression.save_as' | translate"
                    (onClick)="openSaveAsProgression()"
                  />
                }
                @if (sourceProgressionId()) {
                  <p-tag
                    [value]="'library.chord_progression.loaded_from' | translate"
                    severity="secondary"
                  />
                }
              </div>

              @if (loadingFromProgression()) {
                <p-autoComplete
                  id="field-progression-picker"
                  [suggestions]="progressionSearchResults()"
                  field="name"
                  (completeMethod)="searchProgressions($event)"
                  (onSelect)="onProgressionSelected($event)"
                  [placeholder]="'library.chord_progression.load_from' | translate"
                  styleClass="w-full"
                >
                  <ng-template #item let-p>{{ p.name }}</ng-template>
                </p-autoComplete>
              }

              @if (form.controls.generationMode.value === 'random') {
                <p-autoComplete
                  id="field-chords"
                  [suggestions]="chordSearchResults()"
                  field="name"
                  [multiple]="true"
                  [(ngModel)]="chordAutocompleteModel"
                  (completeMethod)="searchChords($event)"
                  (onSelect)="onChordSelected($event)"
                  (onUnselect)="onChordRemoved($event)"
                  [placeholder]="'exercise.chord_changes.chords_placeholder' | translate"
                  styleClass="w-full"
                >
                  <ng-template #item let-chord>{{ chord.name }}</ng-template>
                  <ng-template #selecteditem let-chord>{{ chord.name }}</ng-template>
                </p-autoComplete>

                @if (selectedChords().length > 0) {
                  <div class="chord-pool-list">
                    @for (ref of selectedChords(); track ref.chordId) {
                      <app-chord-fingering-card
                        [chordId]="ref.chordId"
                        [name]="chordNameById(ref.chordId)"
                        [fingeringId]="ref.fingeringId"
                        (fingeringIdChange)="onFingeringChange(ref.chordId, $event)"
                      />
                    }
                  </div>
                }
              } @else {
                <app-chord-sequence-editor
                  fieldId="field-chord-sequence"
                  [initialValue]="fixedChordSequence()"
                  (valueChange)="onFixedSequenceChange($event)"
                />
              }
            </div>

            @if (savingAsProgression()) {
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
                    (onClick)="cancelSaveAsProgression()"
                  />
                  <p-button
                    [label]="'library.chord_progression.save_and_continue' | translate"
                    [disabled]="newProgressionForm.invalid"
                    (onClick)="saveProgression()"
                  />
                </div>
              </div>
            }

            @if (form.controls.generationMode.value === 'random') {
              <div class="field">
                <label
                  >{{ 'exercise.chord_changes.sequential' | translate }} /
                  {{ 'exercise.chord_changes.random_order' | translate }}</label
                >
                <p-selectbutton
                  id="field-sequence-type"
                  [options]="sequenceTypeOptions"
                  [formControl]="form.controls.sequenceType"
                >
                  <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
                </p-selectbutton>
              </div>

              <p-floatlabel>
                <p-inputnumber
                  id="field-sequence-length"
                  [formControl]="form.controls.randomSequenceLength"
                  [min]="2"
                  [max]="32"
                />
                <label for="field-sequence-length">{{
                  'exercise.chord_changes.sequence_length' | translate
                }}</label>
              </p-floatlabel>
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
                  <div style="display: flex; flex-direction: column; gap: 4px;">
                    <span>BPM: {{ variation.bpm ?? ('variation.inherited' | translate) }}</span>
                    <span
                      >{{ 'exercise.chord_changes.beats_per_chord' | translate }}:
                      {{ variation.payload['beatsPerChord'] ?? '—' }}</span
                    >
                    <span
                      >{{ 'exercise.chord_changes.sequence_length' | translate }}:
                      {{ variation.payload['sequenceLength'] ?? '—' }}</span
                    >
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
                  [label]="'exercise.chord_changes.add_variation' | translate"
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

                  <p-floatlabel>
                    <p-inputnumber
                      id="field-var-bpm"
                      [formControl]="variationForm.controls.bpm"
                      [min]="20"
                      [max]="300"
                    />
                    <label for="field-var-bpm">{{ 'variation.field.bpm' | translate }}</label>
                  </p-floatlabel>

                  <p-floatlabel>
                    <p-inputnumber
                      id="field-var-beats-per-chord"
                      [formControl]="variationForm.controls.beatsPerChord"
                      [min]="1"
                      [max]="16"
                    />
                    <label for="field-var-beats-per-chord">{{
                      'exercise.chord_changes.beats_per_chord' | translate
                    }}</label>
                  </p-floatlabel>

                  <p-floatlabel>
                    <p-inputnumber
                      id="field-var-sequence-length"
                      [formControl]="variationForm.controls.sequenceLength"
                      [min]="2"
                      [max]="32"
                    />
                    <label for="field-var-sequence-length">{{
                      'exercise.chord_changes.sequence_length' | translate
                    }}</label>
                  </p-floatlabel>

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
export class ChordChangesExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent
  @ViewChild(ChordSequenceEditorComponent)
  private readonly sequenceEditor?: ChordSequenceEditorComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly variationService = inject(VariationService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly chordService = inject(ChordService)
  private readonly chordProgressionService = inject(ChordProgressionService)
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
  readonly chordSearchResults = signal<Chord[]>([])
  /** Chord pool used when generationMode is 'random' — unique chords, one fingering each. */
  readonly selectedChords = signal<ChordRef[]>([])
  /** Ordered sequence used when generationMode is 'fixed' — repeats allowed, fingering per position. */
  readonly fixedChordSequence = signal<ChordRef[]>([])
  readonly sourceProgressionId = signal<string | null>(null)
  readonly savingAsProgression = signal(false)
  readonly loadingFromProgression = signal(false)
  readonly progressionSearchResults = signal<ChordProgression[]>([])

  chordAutocompleteModel: Chord[] = []
  private readonly chordNameCache = new Map<string, string>()
  /** Bumped whenever chordNameCache is populated asynchronously, so template
   * reads of chordNameById() (a plain Map lookup, not itself a signal) get
   * re-evaluated once names resolve. */
  private readonly chordNameCacheVersion = signal(0)
  newProgressionForm = new FormGroup({ ...createChordProgressionFormControls() })

  readonly sequenceTypeOptions = [
    { label: 'exercise.chord_changes.sequential', value: 'sequential' },
    { label: 'exercise.chord_changes.random_order', value: 'random' },
  ]

  readonly generationModeOptions = [
    { label: 'exercise.generation.fixed', value: 'fixed' },
    { label: 'exercise.generation.random', value: 'random' },
  ]

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    sequenceType: new FormControl<'sequential' | 'random'>('sequential', { nonNullable: true }),
    generationMode: new FormControl<'fixed' | 'random'>('random', { nonNullable: true }),
    randomSequenceLength: new FormControl<number | null>(null),
    chordCount: new FormControl<number>(0, {
      validators: [(c) => ((c.value ?? 0) >= 2 ? null : { minChords: true })],
      nonNullable: true,
    }),
  })

  variationForm = new FormGroup({
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    bpm: new FormControl<number | null>(null),
    beatsPerChord: new FormControl<number | null>(null),
    sequenceLength: new FormControl<number | null>(null),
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
    if ((v.chordCount ?? 0) < 2) {
      items.push({
        key: 'validation.chord_changes.chords_required',
        fieldId: this.activeChordsFieldId(),
      })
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

  activeChordsFieldId(): string {
    return this.form.controls.generationMode.value === 'fixed'
      ? 'field-chord-sequence'
      : 'field-chords'
  }

  activeChordsLabelKey(): string {
    return this.form.controls.generationMode.value === 'fixed'
      ? 'exercise.chord_changes.sequence'
      : 'exercise.chord_changes.chords'
  }

  canSaveAsProgression(): boolean {
    const chords =
      this.form.controls.generationMode.value === 'fixed'
        ? this.fixedChordSequence()
        : this.selectedChords()
    return chords.length >= 2
  }

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const fc = this.form.controls

    const payload = {
      ...extractBaseExercisePayload(this.form),
      type: 'chord_changes' as const,
      payload: {
        version: 1,
        chords: fc.generationMode.value === 'random' ? this.selectedChords() : [],
        sequenceType: fc.sequenceType.value,
        generationMode: fc.generationMode.value,
        sequence: fc.generationMode.value === 'fixed' ? this.fixedChordSequence() : null,
        randomConstraints:
          fc.generationMode.value === 'random' && fc.randomSequenceLength.value
            ? { sequenceLength: fc.randomSequenceLength.value }
            : null,
        chordProgressionId: this.sourceProgressionId(),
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

  searchChords(event: { query: string }): void {
    this.chordService.search(event.query).then((results) => {
      for (const c of results) this.chordNameCache.set(c.id, c.name)
      this.chordSearchResults.set(results)
    })
  }

  chordNameById(id: string): string {
    this.chordNameCacheVersion()
    return this.chordNameCache.get(id) ?? id
  }

  onFingeringChange(chordId: string, fingeringId: string | null): void {
    this.selectedChords.update((list) =>
      list.map((ref) => (ref.chordId === chordId ? { ...ref, fingeringId } : ref)),
    )
    this.isTouched.set(true)
  }

  onChordSelected(event: { value: Chord }): void {
    const chord = event.value
    this.chordNameCache.set(chord.id, chord.name)
    if (!this.selectedChords().find((ref) => ref.chordId === chord.id)) {
      this.selectedChords.update((list) => [...list, { chordId: chord.id, fingeringId: null }])
    }
    this.form.controls.chordCount.setValue(this.selectedChords().length)
    this.isTouched.set(true)
  }

  onChordRemoved(event: { value: Chord }): void {
    const chord = event.value
    this.selectedChords.update((list) => list.filter((ref) => ref.chordId !== chord.id))
    this.form.controls.chordCount.setValue(this.selectedChords().length)
  }

  onFixedSequenceChange(chords: ChordRef[]): void {
    this.fixedChordSequence.set(chords)
    this.form.controls.chordCount.setValue(chords.length)
    this.isTouched.set(true)
  }

  onGenerationModeChange(mode: 'fixed' | 'random'): void {
    if (mode === 'fixed') {
      this.fixedChordSequence.set(this.selectedChords().map((ref) => ({ ...ref })))
      this.form.controls.chordCount.setValue(this.fixedChordSequence().length)
    } else {
      const seen = new Set<string>()
      const pool: ChordRef[] = []
      for (const ref of this.fixedChordSequence()) {
        if (seen.has(ref.chordId)) continue
        seen.add(ref.chordId)
        pool.push({ ...ref })
      }
      this.selectedChords.set(pool)
      this.form.controls.chordCount.setValue(pool.length)
      void this.chordService.search('').then((all) => {
        for (const c of all) this.chordNameCache.set(c.id, c.name)
        this.chordAutocompleteModel = pool.map(
          (ref) =>
            all.find((c) => c.id === ref.chordId) ??
            ({ id: ref.chordId, name: ref.chordId } as Chord),
        )
        this.chordNameCacheVersion.update((v) => v + 1)
      })
    }
    this.isTouched.set(true)
  }

  openProgressionPicker(): void {
    this.loadingFromProgression.set(true)
  }

  searchProgressions(event: { query: string }): void {
    this.chordProgressionService.getAll().then((all) => {
      const q = event.query.toLowerCase()
      this.progressionSearchResults.set(
        q ? all.filter((p) => p.name.toLowerCase().includes(q)) : all,
      )
    })
  }

  async onProgressionSelected(event: { value: ChordProgression }): Promise<void> {
    const progression = event.value

    if (this.form.controls.generationMode.value === 'fixed') {
      this.fixedChordSequence.set(progression.chords)
      this.sequenceEditor?.load(progression.chords)
      this.form.controls.chordCount.setValue(progression.chords.length)
    } else {
      const allChords = await this.chordService.search('')
      const chordMap = new Map(allChords.map((c) => [c.id, c]))
      const seen = new Set<string>()
      const pool: ChordRef[] = []
      for (const ref of progression.chords) {
        if (seen.has(ref.chordId)) continue
        seen.add(ref.chordId)
        pool.push(ref)
      }
      this.selectedChords.set(pool)
      this.chordAutocompleteModel = pool.map(
        (ref) => chordMap.get(ref.chordId) ?? ({ id: ref.chordId, name: ref.chordId } as Chord),
      )
      this.form.controls.chordCount.setValue(pool.length)
    }

    this.sourceProgressionId.set(progression.id)
    this.loadingFromProgression.set(false)
    this.isTouched.set(true)
    this.chordNameCacheVersion.update((v) => v + 1)
  }

  openSaveAsProgression(): void {
    const chords =
      this.form.controls.generationMode.value === 'fixed'
        ? this.fixedChordSequence()
        : this.selectedChords()
    this.newProgressionForm.controls.chords.setValue(chords)
    this.savingAsProgression.set(true)
  }

  cancelSaveAsProgression(): void {
    this.savingAsProgression.set(false)
    this.newProgressionForm.reset({ name: '', chords: [], key: null })
  }

  async saveProgression(): Promise<void> {
    if (this.newProgressionForm.invalid) return
    const progressionPayload = extractChordProgressionPayload(this.newProgressionForm)
    try {
      const prog = await this.chordProgressionService.create(progressionPayload)
      this.sourceProgressionId.set(prog.id)
      this.cancelSaveAsProgression()
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord_progression.save_error'),
      })
    }
  }

  editVariation(v: Variation): void {
    this.variationToEdit.set(v)
    this.showVariationForm.set(true)
    this.variationForm.controls.name.setValue(v.name)
    this.variationForm.controls.bpm.setValue(v.bpm)
    this.variationForm.controls.beatsPerChord.setValue(
      (v.payload?.['beatsPerChord'] as number) ?? null,
    )
    this.variationForm.controls.sequenceLength.setValue(
      (v.payload?.['sequenceLength'] as number) ?? null,
    )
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
      payload: {
        version: 1,
        beatsPerChord: this.variationForm.controls.beatsPerChord.value ?? null,
        sequenceLength: this.variationForm.controls.sequenceLength.value ?? null,
      },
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
    const p = ex.payload as Record<string, unknown> | undefined
    if (!p) return
    this.form.controls.sequenceType.setValue(
      (p['sequenceType'] as 'sequential' | 'random') ?? 'sequential',
    )
    const mode = (p['generationMode'] as 'fixed' | 'random') ?? 'random'
    this.form.controls.generationMode.setValue(mode)
    const rc = p['randomConstraints'] as Record<string, number> | null
    if (rc) this.form.controls.randomSequenceLength.setValue(rc['sequenceLength'] ?? null)

    const pool = ((p['chords'] as unknown[]) ?? []).map((item) => this.toChordRef(item))
    this.selectedChords.set(pool)

    const sequence = ((p['sequence'] as unknown[]) ?? []).map((item) => this.toChordRef(item))
    this.fixedChordSequence.set(sequence)

    this.form.controls.chordCount.setValue(mode === 'fixed' ? sequence.length : pool.length)

    void this.chordService.search('').then((allChords) => {
      for (const c of allChords) this.chordNameCache.set(c.id, c.name)
      this.chordAutocompleteModel = pool.map(
        (ref) =>
          allChords.find((c) => c.id === ref.chordId) ??
          ({ id: ref.chordId, name: ref.chordId } as Chord),
      )
      this.chordNameCacheVersion.update((v) => v + 1)
    })

    if (typeof p['chordProgressionId'] === 'string') {
      this.sourceProgressionId.set(p['chordProgressionId'])
    }
  }

  private toChordRef(item: unknown): ChordRef {
    if (typeof item === 'string') return { chordId: item, fingeringId: null }
    const obj = item as Record<string, unknown>
    return {
      chordId: obj['chordId'] as string,
      fingeringId: (obj['fingeringId'] as string | null) ?? null,
    }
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
