import { Component, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { Router } from '@angular/router'
import { ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import type { TreeNode } from 'primeng/api'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { SelectButton } from 'primeng/selectbutton'
import { TreeSelect } from 'primeng/treeselect'
import { InputNumber } from 'primeng/inputnumber'
import { Textarea } from 'primeng/textarea'
import { Editor } from 'primeng/editor'
import { Accordion, AccordionPanel, AccordionHeader, AccordionContent } from 'primeng/accordion'
import { ToggleButton } from 'primeng/togglebutton'
import { DatePicker } from 'primeng/datepicker'
import { Message } from 'primeng/message'
import { Tag } from 'primeng/tag'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { AutoComplete } from 'primeng/autocomplete'
import { OrderList } from 'primeng/orderlist'
import { ConfirmationService, MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { ExerciseAttachmentPanelComponent } from '../exercise-attachment-panel.component'
import { ExerciseService } from '../../../application/exercise.service'
import { CategoryService } from '../../../application/category.service'
import { VariationService } from '../../../application/variation.service'
import { ChordService } from '../../../application/chord.service'
import type { Exercise } from '../../../domain/exercise'
import type { Variation, VariationState } from '../../../domain/variation'
import type { Chord } from '../../../domain/chord'
import type { CategoryTreeNode } from '../../../domain/category'

interface ChordRef {
  chordId: string
  fingeringId: null
}

@Component({
  selector: 'app-chord-changes-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Button,
    Card,
    FloatLabel,
    InputText,
    SelectButton,
    TreeSelect,
    InputNumber,
    Textarea,
    Editor,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    ToggleButton,
    DatePicker,
    Message,
    Tag,
    ConfirmDialog,
    Toast,
    Skeleton,
    AutoComplete,
    OrderList,
    ValidationSummaryComponent,
    ExerciseAttachmentPanelComponent,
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

    <!-- Loading state -->
    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      </div>
    }

    <!-- Error state -->
    @if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.load_error' | translate" />
        <p-button [label]="'action.retry' | translate" (onClick)="retryLoad()" />
      </div>
    }

    <!-- Form -->
    @if (!loading() && !loadError()) {
      <div class="page-content">
        <!-- Section 1: Identificación -->
        <p-card [header]="'exercise.section.identification' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <p-floatlabel>
              <input
                pInputText
                id="field-name"
                [formControl]="form.controls.name"
                (blur)="isTouched.set(true)"
                style="width: 100%"
              />
              <label for="field-name">{{ 'exercise.field.name' | translate }}</label>
            </p-floatlabel>

            <div class="fields-grid">
              <div class="field">
                <label for="field-difficulty">{{ 'exercise.field.difficulty' | translate }}</label>
                <p-selectbutton
                  id="field-difficulty"
                  [options]="difficultyOptions"
                  [formControl]="form.controls.difficulty"
                />
              </div>

              <div class="field">
                <label for="field-categories">{{ 'exercise.field.categories' | translate }}</label>
                <p-treeselect
                  id="field-categories"
                  [options]="categoryTreeNodes"
                  [formControl]="form.controls.categoryIds"
                  selectionMode="multiple"
                  display="chip"
                  [placeholder]="'exercise.field.categories_placeholder' | translate"
                  styleClass="w-full"
                />
              </div>
            </div>
          </div>
        </p-card>

        <!-- Section 2: Propiedades -->
        <p-card [header]="'exercise.section.properties' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div class="fields-grid">
              <p-floatlabel>
                <p-inputnumber
                  id="field-bpm"
                  [formControl]="form.controls.bpm"
                  [min]="20"
                  [max]="300"
                />
                <label for="field-bpm">{{ 'exercise.field.bpm' | translate }}</label>
              </p-floatlabel>
            </div>

            <p-floatlabel>
              <textarea
                pInputTextarea
                id="field-success-criterion"
                [formControl]="form.controls.successCriterion"
                [rows]="2"
                [autoResize]="true"
                style="width: 100%"
              ></textarea>
              <label for="field-success-criterion">{{
                'exercise.field.success_criterion' | translate
              }}</label>
            </p-floatlabel>

            <p-floatlabel>
              <input
                pInputText
                id="field-url"
                type="url"
                [formControl]="form.controls.url"
                style="width: 100%"
              />
              <label for="field-url">{{ 'exercise.field.url' | translate }}</label>
            </p-floatlabel>

            <div class="field">
              <label for="field-notes">{{ 'exercise.field.notes' | translate }}</label>
              <p-editor
                id="field-notes"
                [formControl]="form.controls.notes"
                [style]="{ height: '120px' }"
              >
                <ng-template #header>
                  <span class="ql-formats">
                    <select class="ql-header">
                      <option value="1"></option>
                      <option value="2"></option>
                      <option value="3"></option>
                      <option selected></option>
                    </select>
                  </span>
                  <span class="ql-formats">
                    <button type="button" class="ql-bold"></button>
                    <button type="button" class="ql-italic"></button>
                    <button type="button" class="ql-underline"></button>
                    <button type="button" class="ql-strike"></button>
                  </span>
                  <span class="ql-formats">
                    <button type="button" class="ql-list" value="ordered"></button>
                    <button type="button" class="ql-list" value="bullet"></button>
                    <button type="button" class="ql-indent" value="-1"></button>
                    <button type="button" class="ql-indent" value="+1"></button>
                  </span>
                  <span class="ql-formats">
                    <button type="button" class="ql-blockquote"></button>
                    <button type="button" class="ql-code-block"></button>
                  </span>
                  <span class="ql-formats">
                    <select class="ql-align"></select>
                  </span>
                  <span class="ql-formats">
                    <select class="ql-color"></select>
                    <select class="ql-background"></select>
                  </span>
                  <span class="ql-formats">
                    <button type="button" class="ql-link"></button>
                    <button type="button" class="ql-image"></button>
                  </span>
                  <span class="ql-formats">
                    <button type="button" class="ql-clean"></button>
                  </span>
                </ng-template>
              </p-editor>
            </div>
          </div>
        </p-card>

        <!-- Section 3: Avanzado (collapsible) -->
        <p-accordion [value]="null">
          <p-accordion-panel value="advanced">
            <p-accordion-header>{{ 'exercise.section.advanced' | translate }}</p-accordion-header>
            <p-accordion-content>
              <div class="fields-grid" style="margin-top: 16px;">
                <div class="field">
                  <label for="field-manual-priority">{{
                    'exercise.field.manual_priority' | translate
                  }}</label>
                  <p-selectbutton
                    id="field-manual-priority"
                    [options]="priorityOptions"
                    [formControl]="form.controls.manualPriority"
                  >
                    <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
                  </p-selectbutton>
                </div>

                <p-togglebutton
                  id="field-favorite"
                  [formControl]="form.controls.favorite"
                  [onLabel]="'exercise.field.favorite_on' | translate"
                  [offLabel]="'exercise.field.favorite_off' | translate"
                  onIcon="pi pi-heart-fill"
                  offIcon="pi pi-heart"
                />

                <p-floatlabel>
                  <p-datepicker
                    id="field-temporary-block"
                    [formControl]="form.controls.temporaryBlockUntil"
                    [minDate]="today"
                    dateFormat="dd/mm/yy"
                    appendTo="body"
                  />
                  <label for="field-temporary-block">{{
                    'exercise.field.temporary_block_until' | translate
                  }}</label>
                </p-floatlabel>
              </div>
            </p-accordion-content>
          </p-accordion-panel>
        </p-accordion>

        <!-- Section 4: Adjuntos -->
        <p-card [header]="'exercise.section.attachments' | translate">
          @if (isEditMode()) {
            <app-exercise-attachment-panel [exerciseId]="exercise()?.id ?? null" />
          } @else {
            <p-message severity="info" [text]="'exercise.attachments.save_first' | translate" />
          }
        </p-card>

        <!-- Section 5: Chord Changes -->
        <p-card [header]="'exercise.section.chord_changes' | translate">
          <div style="display: flex; flex-direction: column; gap: 16px;">
            <!-- Chord picker -->
            <div class="field-group">
              <label for="field-chords">{{ 'exercise.chord_changes.chords' | translate }}</label>
              <p-autoComplete
                id="field-chords"
                [suggestions]="chordSearchResults()"
                field="name"
                [multiple]="true"
                (completeMethod)="searchChords($event)"
                (onSelect)="onChordSelected($event)"
                (onUnselect)="onChordRemoved($event)"
                [placeholder]="'exercise.chord_changes.chords_placeholder' | translate"
                styleClass="w-full"
              >
                <ng-template #item let-chord>{{ chord.name }}</ng-template>
                <ng-template #selecteditem let-chord>{{ chord.name }}</ng-template>
              </p-autoComplete>
            </div>

            <!-- Sequence type -->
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

            <!-- Generation mode -->
            <div class="field">
              <label
                >{{ 'exercise.generation.fixed' | translate }} /
                {{ 'exercise.generation.random' | translate }}</label
              >
              <p-selectbutton
                id="field-generation-mode"
                [options]="generationModeOptions"
                [formControl]="form.controls.generationMode"
              >
                <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
              </p-selectbutton>
            </div>

            <!-- Fixed sequence editor -->
            @if (form.controls.generationMode.value === 'fixed') {
              <div class="field-group">
                <label for="field-sequence">{{
                  'exercise.chord_changes.sequence' | translate
                }}</label>
                <p-orderlist
                  id="field-sequence"
                  [value]="fixedSequence()"
                  [dragdrop]="true"
                  (onReorder)="onSequenceReorder($event)"
                >
                  <ng-template #item let-item>{{ item.name }}</ng-template>
                </p-orderlist>
              </div>
            }

            <!-- Random constraints -->
            @if (form.controls.generationMode.value === 'random') {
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
                      {{ variation.payload?.['beatsPerChord'] ?? '—' }}</span
                    >
                    <span
                      >{{ 'exercise.chord_changes.sequence_length' | translate }}:
                      {{ variation.payload?.['sequenceLength'] ?? '—' }}</span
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
                      [placeholder]="'variation.field.bpm_placeholder' | translate"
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

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly categoryService = inject(CategoryService)
  private readonly variationService = inject(VariationService)
  private readonly chordService = inject(ChordService)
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
  readonly selectedChords = signal<ChordRef[]>([])
  readonly fixedSequence = signal<Chord[]>([])

  readonly today = new Date()

  readonly difficultyOptions = [1, 2, 3, 4, 5].map((n) => ({ label: String(n), value: n }))

  readonly priorityOptions = [
    { label: 'exercise.priority.low', value: 'low' },
    { label: 'exercise.priority.normal', value: 'normal' },
    { label: 'exercise.priority.high', value: 'high' },
  ]

  readonly sequenceTypeOptions = [
    { label: 'exercise.chord_changes.sequential', value: 'sequential' },
    { label: 'exercise.chord_changes.random_order', value: 'random' },
  ]

  readonly generationModeOptions = [
    { label: 'exercise.generation.fixed', value: 'fixed' },
    { label: 'exercise.generation.random', value: 'random' },
  ]

  categoryTreeNodes: TreeNode[] = []

  form = new FormGroup({
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    difficulty: new FormControl<number | null>(null, [Validators.required]),
    categoryIds: new FormControl<TreeNode[]>([], { validators: [this.atLeastOneValidator()] }),
    bpm: new FormControl<number | null>(null),
    successCriterion: new FormControl<string | null>(null),
    url: new FormControl<string | null>(null),
    notes: new FormControl<string | null>(null),
    manualPriority: new FormControl<string | null>(null),
    favorite: new FormControl(false, { nonNullable: true }),
    temporaryBlockUntil: new FormControl<Date | null>(null),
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
    if (!v.name || !v.name.trim()) {
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    }
    if (v.difficulty === null || v.difficulty === undefined) {
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    }
    const cats = v.categoryIds
    if (!cats || cats.length === 0) {
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    }
    if (this.selectedChords().length < 2) {
      items.push({ key: 'validation.chord_changes.chords_required', fieldId: 'field-chords' })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    const cats = await this.categoryService.getAll()
    this.categoryTreeNodes = this.toTreeNodes(cats)

    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillForm(this.exerciseInput)
      await this.loadVariations(this.exerciseInput.id)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) {
        await this.loadExercise(id)
      }
    }
  }

  navigateBack(): void {
    this.router.navigate(['/exercises'])
  }

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const categoryIds = (this.form.controls.categoryIds.value ?? [])
      .map((n: TreeNode) => n['key'] as string)
      .filter(Boolean)

    const fc = this.form.controls
    const tempBlock = fc.temporaryBlockUntil.value

    const chordIds = this.selectedChords().map((ref) => ref.chordId)
    const exercisePayload = {
      version: 1,
      chords: chordIds,
      sequenceType: fc.sequenceType.value,
      generationMode: fc.generationMode.value,
      sequence: fc.generationMode.value === 'fixed' ? this.fixedSequence().map((c) => c.id) : null,
      randomConstraints:
        fc.generationMode.value === 'random' && fc.randomSequenceLength.value
          ? { sequenceLength: fc.randomSequenceLength.value }
          : null,
    }

    const saveData = {
      name: fc.name.value.trim(),
      description: fc.successCriterion.value ?? null,
      difficulty: fc.difficulty.value!,
      bpm: fc.bpm.value ?? null,
      notes: fc.notes.value ?? null,
      manualPriority: (fc.manualPriority.value ?? null) as never,
      favorite: fc.favorite.value,
      temporaryBlockUntil: tempBlock ? tempBlock.toISOString() : null,
      url: fc.url.value ?? null,
      categoryIds,
      type: 'chord_changes',
      payload: exercisePayload,
    }

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, saveData)
      } else {
        await this.exerciseService.create(saveData)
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
    this.chordSearchResults.set(this.chordService.search(event.query))
  }

  onChordSelected(event: { value: Chord }): void {
    const chord = event.value
    if (!this.selectedChords().find((ref) => ref.chordId === chord.id)) {
      this.selectedChords.update((list) => [...list, { chordId: chord.id, fingeringId: null }])
      if (this.form.controls.generationMode.value === 'fixed') {
        this.fixedSequence.update((seq) => [...seq, chord])
      }
    }
    this.form.controls.chordCount.setValue(this.selectedChords().length)
    this.isTouched.set(true)
  }

  onChordRemoved(event: { value: Chord }): void {
    const chord = event.value
    this.selectedChords.update((list) => list.filter((ref) => ref.chordId !== chord.id))
    this.fixedSequence.update((seq) => seq.filter((c) => c.id !== chord.id))
    this.form.controls.chordCount.setValue(this.selectedChords().length)
  }

  onSequenceReorder(event: { value: Chord[] }): void {
    this.fixedSequence.set(event.value)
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

  async retryLoad(): Promise<void> {
    const id = this.exercise()?.id ?? this.route.snapshot.paramMap.get('id')
    if (id) await this.loadExercise(id)
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      this.fillForm(ex)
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

  private fillForm(ex: Exercise): void {
    const selectedNodes = this.findNodesByIds(
      this.categoryTreeNodes,
      new Set(ex.categories.map((c) => c.id)),
    )

    this.form.controls.name.setValue(ex.name)
    this.form.controls.difficulty.setValue(ex.difficulty)
    this.form.controls.categoryIds.setValue(selectedNodes)
    this.form.controls.bpm.setValue(ex.bpm)
    this.form.controls.successCriterion.setValue(ex.description)
    this.form.controls.url.setValue(ex.url)
    this.form.controls.notes.setValue(ex.notes)
    this.form.controls.manualPriority.setValue(ex.manualPriority)
    this.form.controls.favorite.setValue(ex.favorite)
    this.form.controls.temporaryBlockUntil.setValue(
      ex.temporaryBlockUntil ? new Date(ex.temporaryBlockUntil) : null,
    )

    const p = ex.payload as Record<string, unknown> | undefined
    if (p) {
      this.form.controls.sequenceType.setValue(
        (p['sequenceType'] as 'sequential' | 'random') ?? 'sequential',
      )
      this.form.controls.generationMode.setValue(
        (p['generationMode'] as 'fixed' | 'random') ?? 'random',
      )
      const rc = p['randomConstraints'] as Record<string, number> | null
      if (rc) {
        this.form.controls.randomSequenceLength.setValue(rc['sequenceLength'] ?? null)
      }
      const chordIds = (p['chords'] as string[]) ?? []
      this.selectedChords.set(chordIds.map((id) => ({ chordId: id, fingeringId: null })))
      this.form.controls.chordCount.setValue(chordIds.length)
      const chords = chordIds.map((id) => ({ id, name: id }))
      this.fixedSequence.set(chords)
    }
  }

  private toTreeNodes(cats: CategoryTreeNode[]): TreeNode[] {
    return cats.map((cat) => ({
      key: cat.id,
      label: cat.name,
      data: cat,
      children: this.toTreeNodes(cat.children),
    }))
  }

  private findNodesByIds(nodes: TreeNode[], ids: Set<string>): TreeNode[] {
    const result: TreeNode[] = []
    for (const node of nodes) {
      if (node['key'] && ids.has(node['key'] as string)) result.push(node)
      if (node.children?.length) {
        result.push(...this.findNodesByIds(node.children, ids))
      }
    }
    return result
  }

  private atLeastOneValidator() {
    return (control: { value: unknown }) => {
      const val = control.value as TreeNode[]
      return val && val.length > 0 ? null : { required: true }
    }
  }
}
