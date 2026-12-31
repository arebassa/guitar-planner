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
import { Message } from 'primeng/message'
import { Tag } from 'primeng/tag'
import { AutoComplete } from 'primeng/autocomplete'
import { SelectButton } from 'primeng/selectbutton'
import { Select } from 'primeng/select'
import { InputNumber } from 'primeng/inputnumber'
import { FloatLabel } from 'primeng/floatlabel'

import { ConfirmDialog } from 'primeng/confirmdialog'
import { Toast } from 'primeng/toast'
import { ConfirmationService, MessageService } from 'primeng/api'
import type { ValidationItem } from '../../shared/validation-summary.component'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../../shared/form-page-shell.component'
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
import {
  AVAILABLE_KEYS,
  DEGREE_OPTIONS,
  QUALITY_OPTIONS,
  MODE_OPTIONS,
  toRoman,
  qualityLabel,
  resolveProgression,
} from './degree-resolver.utils'
import { ProgressionChordsEditorComponent, newEntryId } from './progression-chords-editor.component'
import { ProgressionBarsComponent } from '../../shared/progression-bars.component'
import { harmonyOf, timelineOf } from '../../shared/chord-progression-view'
import {
  barsPerCycle,
  DEFAULT_BEATS_PER_CHORD,
  DEFAULT_PROGRESSION_BPM,
  pulsesPerBar,
  totalPulses,
  type ChordEntry,
  type DegreeEntry,
  type Harmony,
} from '../../../domain/chord-progression-exercise'

import { ConfigOverridesComponent } from '../../shared/config-overrides.component'
import type { Overrides } from '../../../domain/config-overrides'
import { CHORD_PROGRESSION_OVERRIDE_FIELDS } from '../../../domain/tempo-override-fields'

@Component({
  selector: 'app-chord-progression-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    Button,
    Card,
    Message,
    Tag,
    AutoComplete,
    SelectButton,
    Select,
    InputNumber,
    FloatLabel,

    ConfirmDialog,
    Toast,
    FormPageShellComponent,
    FormPageShellContentDirective,
    ExerciseFormBaseFieldsComponent,
    ConfigOverridesComponent,
    StrummingPatternFormComponent,
    ProgressionChordsEditorComponent,
    ProgressionBarsComponent,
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
      .degree-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .degree-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-ground);
      }
      .degree-row__roman {
        font-weight: 700;
        min-width: 32px;
      }
      .degree-row__quality {
        flex: 1;
        color: var(--text-color-secondary);
        font-size: 0.875rem;
      }
      .degree-row__chord {
        font-weight: 600;
        min-width: 48px;
        text-align: right;
      }
      .add-degree-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 4px;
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
      .inline-pattern-form {
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        display: flex;
        flex-direction: column;
        gap: 16px;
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
      .resolved-chords {
        font-size: 0.875rem;
        color: var(--text-color-secondary);
        margin-top: 4px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      @media (max-width: 767px) {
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

    <app-form-page-shell
      [titleText]="isEditMode() ? (exercise()?.name ?? null) : null"
      titleKey="exercise.type_chord_progression"
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="exercise.load_error"
      contentWidth="fluid"
      [showSaveButton]="true"
      [canSave]="!form.invalid && isTouched()"
      [saveTooltip]="pendingValidations()[0]?.key | translate"
      [validationItems]="pendingValidations()"
      (back)="navigateBack()"
      (save)="onSave()"
    >
      <ng-template formPageShellContent>
        <!-- Sections 1-4 base -->
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <!-- Section 5: Definición de la progresión -->
        <p-card [header]="'exercise.chord_progression.section_definition' | translate">
          <div style="display:flex;flex-direction:column;gap:20px;">
            <div class="field">
              <label>{{ 'exercise.chord_progression.harmony' | translate }}</label>
              <p-selectbutton
                [options]="harmonyOptions"
                [formControl]="form.controls.harmony"
                optionValue="value"
                [allowEmpty]="false"
                (onChange)="onHarmonyChange()"
              >
                <ng-template #item let-option>{{ option.label | translate }}</ng-template>
              </p-selectbutton>
              @if (discarded(); as other) {
                <p-message
                  severity="warn"
                  [text]="'exercise.chord_progression.discard_' + other | translate"
                />
              }
            </div>

            @if (harmony() === 'chords') {
              <app-progression-chords-editor
                [entries]="chordEntries()"
                [inheritedBeats]="inheritedBeats()"
                (entriesChange)="onChordsChange($event)"
                (namesChange)="chordNames.set($event)"
              />
            } @else {
              <!-- Mode -->
              <div class="field">
                <label>{{ 'exercise.chord_progression.mode' | translate }}</label>
                <p-selectbutton
                  [options]="modeOptions"
                  [formControl]="form.controls.mode"
                  optionLabel="label"
                  optionValue="value"
                  (onChange)="isTouched.set(true)"
                />
              </div>

              <!-- Degrees -->
              <div class="field">
                <label>{{ 'exercise.chord_progression.degrees' | translate }}</label>

                @if (degrees().length > 0) {
                  <div class="degree-list">
                    @for (entry of degrees(); track $index; let i = $index) {
                      <div class="degree-row">
                        <span class="degree-row__roman">{{ toRoman(entry.degree) }}</span>
                        <span class="degree-row__quality">{{ qualityLabel(entry.quality) }}</span>
                        <span class="degree-row__chord">
                          {{ previewKey() ? resolveDeg(previewKey()!, entry) : '—' }}
                        </span>
                        <p-inputnumber
                          [ngModel]="entry.beats ?? null"
                          [min]="1"
                          [max]="64"
                          [inputStyle]="{ width: '9ch' }"
                          [ariaLabel]="'exercise.chord_progression.beats' | translate"
                          [placeholder]="
                            'exercise.chord_progression.inherited_beats'
                              | translate: { count: inheritedBeats() }
                          "
                          (onInput)="setDegreeBeats(i, $event.value)"
                          (ngModelChange)="setDegreeBeats(i, $event)"
                        />
                        <p-button
                          [text]="true"
                          severity="danger"
                          icon="pi pi-trash"
                          size="small"
                          (onClick)="removeDegree(i)"
                        />
                      </div>
                    }
                  </div>
                }

                <!-- Add degree row -->
                @if (!addingDegree()) {
                  <p-button
                    [text]="true"
                    icon="pi pi-plus"
                    [label]="'exercise.chord_progression.add_degree' | translate"
                    (onClick)="addingDegree.set(true)"
                  />
                } @else {
                  <div class="add-degree-row">
                    <p-select
                      id="field-new-degree"
                      [options]="degreeOptions"
                      [(ngModel)]="newDegreeValue"
                      optionLabel="label"
                      optionValue="value"
                      style="width:90px"
                    />
                    <p-select
                      id="field-new-quality"
                      [options]="qualityOptions"
                      [(ngModel)]="newDegreeQuality"
                      optionLabel="label"
                      optionValue="value"
                      style="min-width:130px"
                    />
                    <p-button
                      icon="pi pi-check"
                      [label]="'action.add' | translate"
                      (onClick)="confirmAddDegree()"
                    />
                    <p-button
                      [text]="true"
                      severity="secondary"
                      [label]="'action.cancel' | translate"
                      (onClick)="addingDegree.set(false)"
                    />
                  </div>
                }

                @if (degrees().length > 0) {
                  <div style="font-size:.8rem;color:var(--text-color-secondary);margin-top:4px">
                    {{ 'exercise.chord_progression.preview_hint' | translate }}
                    <p-select
                      [options]="availableKeys"
                      [(ngModel)]="previewKeyModel"
                      placeholder="—"
                      [showClear]="true"
                      style="margin-left:8px;width:80px"
                    />
                  </div>
                }
              </div>

              <div class="field">
                <label for="field-initial-key">{{
                  'exercise.chord_progression.initial_key' | translate
                }}</label>
                <p-select
                  inputId="field-initial-key"
                  [options]="availableKeys"
                  [formControl]="form.controls.key"
                  [showClear]="true"
                  [placeholder]="form.controls.mode.value === 'minor' ? 'A' : 'C'"
                  styleClass="w-full"
                  (onChange)="isTouched.set(true)"
                />
              </div>
            }
          </div>
        </p-card>

        <!-- Section 6: Patrón de rasgueo -->
        <p-card [header]="'exercise.chord_progression.strumming_pattern' | translate">
          <div style="display:flex;flex-direction:column;gap:16px;">
            @if (!selectedPattern() && !creatingPattern()) {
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
                (onClick)="creatingPattern.set(true)"
              />
            }

            @if (selectedPattern() && !creatingPattern()) {
              <div class="selected-pattern-summary">
                <span style="flex:1;font-weight:600">{{ selectedPattern()?.name }}</span>
                <span style="font-size:.8rem;color:var(--text-color-secondary)">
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

            @if (creatingPattern()) {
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

        <app-config-overrides
          [fields]="overrideFields"
          [inherited]="{ beatsPerChord: 4 }"
          [value]="overrides()"
          (valueChange)="onOverridesChange($event)"
        />

        @if (preview(); as p) {
          <p-card [header]="'exercise.chord_progression.preview' | translate">
            <p class="resolved-chords">
              {{
                'exercise.chord_progression.cycle'
                  | translate: { pulses: p.pulses, seconds: p.seconds, bpm: p.bpm }
              }}
            </p>
            <app-progression-bars
              [chords]="p.chords"
              [pattern]="selectedPattern()"
              [barCount]="p.bars"
              [dimNextCycle]="true"
            />
          </p-card>
        }

        <!-- Section 7: Variaciones (edit mode) -->
        @if (isEditMode()) {
          <p-card [header]="'exercise.section.variations' | translate">
            @if (variations().length === 0) {
              <p-message severity="info" [text]="'exercise.variations.empty' | translate" />
            }

            @for (v of variations(); track v.id) {
              <p-card class="variation-card">
                <ng-template pTemplate="header">
                  <div style="display:flex;align-items:center;gap:8px;padding:12px 16px 0">
                    <span style="font-weight:600;flex:1">{{ v.name }}</span>
                    <p-tag
                      [severity]="variationStateSeverity(v.state)"
                      [value]="'variation.state.' + v.state | translate"
                    />
                  </div>
                </ng-template>
                <div>
                  @if (harmony() === 'degrees' && v.payload['key']) {
                    <div style="font-weight:500">
                      {{ v.payload['key'] }}
                      {{ form.controls.mode.value === 'major' ? '(mayor)' : '(menor)' }}
                    </div>
                    <div class="resolved-chords">
                      {{ resolveVariationChords(v) }}
                    </div>
                  }
                  <div class="resolved-chords" data-testid="variation-effective">
                    {{ 'exercise.chord_progression.strumming_pattern' | translate }}:
                    {{ patternName(v) }}
                    @if (!v.payload['strummingPatternId']) {
                      ({{ 'variation.inherited' | translate }})
                    }
                    · {{ v.bpm ?? baseBpm() }} BPM
                    @if (!v.bpm) {
                      ({{ 'variation.inherited' | translate }})
                    }
                  </div>
                </div>
                <ng-template pTemplate="footer">
                  <div class="variation-card__footer">
                    <p-button
                      [text]="true"
                      icon="pi pi-pencil"
                      [ariaLabel]="'action.edit' | translate"
                      (onClick)="editVariation(v)"
                    />
                    <p-button
                      [text]="true"
                      severity="danger"
                      icon="pi pi-archive"
                      [ariaLabel]="'action.archive' | translate"
                      (onClick)="archiveVariation(v)"
                    />
                  </div>
                </ng-template>
              </p-card>
            }

            @if (!showVariationForm()) {
              <div style="margin-top:12px">
                <p-button
                  [outlined]="true"
                  icon="pi pi-plus"
                  [label]="'exercise.chord_progression.add_variation' | translate"
                  (onClick)="showVariationForm.set(true)"
                />
              </div>
            }

            @if (showVariationForm()) {
              <div class="variation-form" style="margin-top:12px">
                <p-floatlabel>
                  <input
                    pInputText
                    id="field-var-name"
                    [formControl]="variationForm.controls.name"
                    style="width:100%"
                  />
                  <label for="field-var-name">{{ 'variation.field.name' | translate }}</label>
                </p-floatlabel>

                @if (harmony() === 'degrees') {
                  <div class="field">
                    <label for="field-var-key">
                      {{ 'exercise.chord_progression.variation_key' | translate }}
                    </label>
                    <p-select
                      inputId="field-var-key"
                      [options]="availableKeys"
                      [formControl]="variationForm.controls.key"
                      [showClear]="true"
                      [placeholder]="'variation.inherit' | translate"
                      styleClass="w-full"
                    />
                  </div>
                }

                <div class="field">
                  <label for="field-var-pattern">
                    {{ 'variation.strumming_pattern' | translate }}
                  </label>
                  <p-select
                    inputId="field-var-pattern"
                    [options]="compatiblePatterns()"
                    optionLabel="name"
                    optionValue="id"
                    [formControl]="variationForm.controls.strummingPatternId"
                    [showClear]="true"
                    [filter]="true"
                    filterBy="name"
                    [placeholder]="
                      ('variation.inherit' | translate) + ': ' + (selectedPattern()?.name ?? '—')
                    "
                    styleClass="w-full"
                  />
                </div>

                <div class="field">
                  <label for="field-var-bpm">{{ 'variation.field.bpm' | translate }}</label>
                  <p-inputnumber
                    id="field-var-bpm"
                    [formControl]="variationForm.controls.bpm"
                    [min]="20"
                    [max]="300"
                    [showClear]="true"
                    [placeholder]="('variation.inherit' | translate) + ': ' + baseBpm()"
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
          </p-card>
        }
      </ng-template>
    </app-form-page-shell>
  `,
})
export class ChordProgressionExerciseFormComponent implements OnInit {
  @Input() exerciseInput: Exercise | null = null
  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly variationService = inject(VariationService)
  private readonly strummingPatternService = inject(StrummingPatternService)
  private readonly messageService = inject(MessageService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly t = inject(TranslateService)

  // exposed to template
  readonly modeOptions = MODE_OPTIONS
  readonly degreeOptions = DEGREE_OPTIONS
  readonly qualityOptions = QUALITY_OPTIONS
  readonly availableKeys = AVAILABLE_KEYS
  readonly toRoman = toRoman
  readonly qualityLabel = qualityLabel

  // signals
  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly variations = signal<Variation[]>([])
  readonly showVariationForm = signal(false)
  readonly variationToEdit = signal<Variation | null>(null)
  readonly selectedPattern = signal<StrummingPattern | null>(null)
  readonly patternSearchResults = signal<StrummingPattern[]>([])
  readonly creatingPattern = signal(false)
  readonly addingDegree = signal(false)
  readonly degrees = signal<DegreeEntry[]>([])
  readonly previewKey = signal<string | null>(null)

  readonly harmonyOptions: { value: Harmony; label: string }[] = [
    { value: 'degrees', label: 'exercise.chord_progression.by_degrees' },
    { value: 'chords', label: 'exercise.chord_progression.by_chords' },
  ]
  readonly harmony = signal<Harmony>('degrees')
  readonly chordEntries = signal<ChordEntry[]>([])
  readonly chordNames = signal(new Map<string, string>())
  readonly patterns = signal<StrummingPattern[]>([])

  newDegreeValue = 1
  newDegreeQuality = 'minor'

  get previewKeyModel(): string | null {
    return this.previewKey()
  }
  set previewKeyModel(v: string | null) {
    this.previewKey.set(v)
  }

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
    harmony: new FormControl<Harmony>('degrees', { nonNullable: true }),
    key: new FormControl<string | null>(null),
    mode: new FormControl<string>('minor', {
      validators: [Validators.required],
      nonNullable: true,
    }),
    strummingPatternRef: new FormControl<string | null>(null, {
      validators: [Validators.required],
    }),
    degreesValid: new FormControl<boolean>(false, {
      validators: [Validators.requiredTrue],
    }),
  })

  variationForm = new FormGroup({
    name: new FormControl<string>('', { validators: [Validators.required], nonNullable: true }),
    key: new FormControl<string | null>(null),
    bpm: new FormControl<number | null>(null),
    strummingPatternId: new FormControl<string | null>(null),
  })

  newPatternForm = new FormGroup({ ...createStrummingPatternFormControls() })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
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
    if (this.harmony() === 'chords' && this.chordEntries().length === 0)
      items.push({
        key: 'validation.chord_progression.chords_missing',
        fieldId: 'field-chord-search',
      })
    if (this.harmony() === 'degrees' && this.degrees().length === 0)
      items.push({
        key: 'validation.chord_progression.degrees_required',
        fieldId: 'field-new-degree',
      })
    if (!v.strummingPatternRef)
      items.push({
        key: 'validation.chord_progression.pattern_required',
        fieldId: 'field-pattern-picker',
      })
    return items
  })

  readonly overrides = signal<Overrides>({})
  readonly overrideFields = CHORD_PROGRESSION_OVERRIDE_FIELDS

  onOverridesChange(overrides: Overrides): void {
    this.overrides.set(overrides)
    this.isTouched.set(true)
  }

  private overridesEntry(): { overrides?: Overrides } {
    const overrides = this.overrides()
    return Object.keys(overrides).length > 0 ? { overrides } : {}
  }

  inheritedBeats(): number {
    const own = this.overrides()['beatsPerChord']
    return typeof own === 'number' ? own : DEFAULT_BEATS_PER_CHORD
  }

  onHarmonyChange(): void {
    this.harmony.set(this.form.controls.harmony.value)
    this.syncDegreesValidity(this.degrees())
    this.isTouched.set(true)
  }

  onChordsChange(entries: ChordEntry[]): void {
    this.chordEntries.set(entries)
    this.syncDegreesValidity(this.degrees())
    this.isTouched.set(true)
  }

  /** The definition saving would drop, when the other one is not empty. */
  discarded(): Harmony | null {
    if (this.harmony() === 'chords') return this.degrees().length ? 'degrees' : null
    return this.chordEntries().length ? 'chords' : null
  }

  setDegreeBeats(index: number, value: number | string | null): void {
    const beats = typeof value === 'number' && value >= 1 ? Math.min(64, value) : undefined
    this.degrees.set(
      this.degrees().map((d, i) => {
        if (i !== index) return d
        const { beats: _previous, ...rest } = d
        return beats === undefined ? rest : { ...rest, beats }
      }),
    )
    this.isTouched.set(true)
  }

  baseBpm(): number {
    return this.form.controls.bpm.value ?? DEFAULT_PROGRESSION_BPM
  }

  /** What one turn of the progression looks and lasts like. */
  preview() {
    const payload = {
      harmony: this.harmony(),
      mode: this.form.controls.mode.value,
      degrees: this.degrees(),
      overrides: this.overrides(),
    }
    const named = this.chordEntries().map((e) => ({ ...e, name: this.chordNames().get(e.chordId) }))
    const key = this.previewKey() ?? this.form.controls.key.value
    const chords = timelineOf(payload, key, named)
    if (chords.length === 0) return null
    const pulses = totalPulses(chords)
    const bpm = this.baseBpm()
    return {
      chords,
      pulses,
      bpm,
      seconds: Math.round((pulses * 600) / bpm) / 10,
      bars: barsPerCycle(chords, pulsesPerBar(this.selectedPattern()?.timeSignature ?? '4/4')),
    }
  }

  compatiblePatterns(): StrummingPattern[] {
    const base = this.selectedPattern()?.timeSignature
    return this.patterns().filter((p) => !base || p.timeSignature === base)
  }

  patternName(v: Variation): string {
    const id = v.payload?.['strummingPatternId'] as string | undefined
    if (!id) return this.selectedPattern()?.name ?? '—'
    return this.patterns().find((p) => p.id === id)?.name ?? '—'
  }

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

  // --- Degrees ---

  confirmAddDegree(): void {
    const updated = [
      ...this.degrees(),
      { degree: this.newDegreeValue, quality: this.newDegreeQuality },
    ]
    this.degrees.set(updated)
    this.syncDegreesValidity(updated)
    this.addingDegree.set(false)
    this.isTouched.set(true)
  }

  removeDegree(index: number): void {
    const updated = this.degrees().filter((_, i) => i !== index)
    this.degrees.set(updated)
    this.syncDegreesValidity(updated)
    this.isTouched.set(true)
  }

  resolveDeg(key: string, entry: DegreeEntry): string {
    return resolveProgression(key, this.form.controls.mode.value, [entry])[0] ?? '—'
  }

  resolveVariationChords(v: Variation): string {
    const key = v.payload?.['key'] as string | undefined
    if (!key || this.degrees().length === 0) return ''
    const chords = resolveProgression(key, this.form.controls.mode.value, this.degrees())
    return chords.join(' – ')
  }

  // --- Pattern picker ---

  searchPatterns(event: { query: string }): void {
    this.strummingPatternService.getAll().then((all) => {
      const q = event.query.toLowerCase()
      this.patternSearchResults.set(q ? all.filter((p) => p.name.toLowerCase().includes(q)) : all)
    })
  }

  onPatternSelected(event: { value: StrummingPattern }): void {
    this.selectedPattern.set(event.value)
    this.form.controls.strummingPatternRef.setValue(event.value.id)
    this.isTouched.set(true)
  }

  clearSelectedPattern(): void {
    this.selectedPattern.set(null)
    this.form.controls.strummingPatternRef.setValue(null)
  }

  cancelNewPattern(): void {
    this.creatingPattern.set(false)
    this.newPatternForm.reset()
  }

  async saveAndUsePattern(): Promise<void> {
    if (this.newPatternForm.invalid) return
    try {
      const pattern = await this.strummingPatternService.create(
        extractStrummingPatternPayload(this.newPatternForm),
      )
      this.selectedPattern.set(pattern)
      this.form.controls.strummingPatternRef.setValue(pattern.id)
      this.creatingPattern.set(false)
      this.newPatternForm.reset()
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.save_error'),
      })
    }
  }

  // --- Variations ---

  editVariation(v: Variation): void {
    this.variationToEdit.set(v)
    this.variationForm.setValue({
      name: v.name,
      key: (v.payload?.['key'] as string) ?? null,
      bpm: v.bpm ?? null,
      strummingPatternId: (v.payload?.['strummingPatternId'] as string) ?? null,
    })
    this.showVariationForm.set(true)
  }

  cancelVariationForm(): void {
    this.showVariationForm.set(false)
    this.variationToEdit.set(null)
    this.variationForm.reset({ name: '', key: null, bpm: null, strummingPatternId: null })
  }

  async saveVariation(): Promise<void> {
    if (this.variationForm.invalid) return
    const val = this.variationForm.getRawValue()
    // Keeps what this form does not edit, such as `overrides`.
    const {
      key: _key,
      strummingPatternId: _pattern,
      ...kept
    } = this.variationToEdit()?.payload ?? {}
    const payload = {
      ...kept,
      version: 1,
      ...(this.harmony() === 'degrees' && val.key && { key: val.key }),
      ...(val.strummingPatternId && { strummingPatternId: val.strummingPatternId }),
    }
    const exerciseId = this.exercise()!.id
    try {
      const toEdit = this.variationToEdit()
      if (toEdit) {
        await this.variationService.update(exerciseId, toEdit.id, {
          name: val.name,
          // `null` goes back to the tempo of the exercise.
          bpm: val.bpm,
          payload,
        })
      } else {
        await this.variationService.create(exerciseId, {
          name: val.name,
          bpm: val.bpm ?? undefined,
          payload,
        })
      }
      await this.loadVariations(exerciseId)
      this.cancelVariationForm()
    } catch (err) {
      this.showSaveError(err, 'exercise.variation_save_error')
    }
  }

  archiveVariation(v: Variation): void {
    this.confirmationService.confirm({
      message: this.t.instant('exercise.variation_archive_confirm', { name: v.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.variationService.archive(this.exercise()!.id, v.id)
          await this.loadVariations(this.exercise()!.id)
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('exercise.variation_archive_error'),
          })
        }
      },
    })
  }

  variationStateSeverity(state: VariationState): 'success' | 'danger' | 'secondary' {
    if (state === 'accepted') return 'success'
    if (state === 'rejected') return 'danger'
    return 'secondary'
  }

  // --- Save ---

  async onSave(): Promise<void> {
    if (this.form.invalid || !this.isTouched()) return

    const payload = {
      ...extractBaseExercisePayload(this.form),
      type: 'chord_progression' as const,
      payload: {
        ...this.harmonyPayload(),
        strummingPatternRef: this.form.controls.strummingPatternRef.value!,
        generationMode: 'fixed',
        randomConstraints: null,
        ...this.overridesEntry(),
      },
    }

    try {
      if (this.isEditMode()) {
        await this.exerciseService.update(this.exercise()!.id, payload)
      } else {
        const created = await this.exerciseService.create(payload)
        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) await this.attachmentService.upload(created.id, file)
        for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
          await this.bookRefService.create(created.id, ref)
        }
      }
      this.router.navigate(['/exercises'])
    } catch (err) {
      this.showSaveError(err, 'exercise.save_error')
    }
  }

  // --- Private ---

  /** Degrees without their own durations or key keep the version 1 shape. */
  private harmonyPayload() {
    if (this.harmony() === 'chords') {
      return { version: 2 as const, harmony: 'chords' as const, chords: this.chordEntries() }
    }
    const mode = this.form.controls.mode.value
    const degrees = this.degrees()
    const key = this.form.controls.key.value
    if (!key && degrees.every((d) => d.beats === undefined)) {
      return { version: 1 as const, mode, degrees }
    }
    return {
      version: 2 as const,
      harmony: 'degrees' as const,
      mode,
      degrees,
      ...(key && { key }),
    }
  }

  /** The API names the field and position that are wrong: show it. */
  private showSaveError(err: unknown, key: string): void {
    const reason = (err as { error?: { error?: string } })?.error?.error
    this.messageService.add({
      severity: 'error',
      summary: this.t.instant('common.error'),
      detail: reason ? `${this.t.instant(key)}: ${reason}` : this.t.instant(key),
      life: 8000,
    })
  }

  private syncDegreesValidity(degrees: DegreeEntry[]): void {
    const entries = this.harmony() === 'chords' ? this.chordEntries() : degrees
    this.form.controls.degreesValid.setValue(entries.length > 0)
    this.form.controls.degreesValid.markAsDirty()
  }

  private async fillTypeFields(ex: Exercise): Promise<void> {
    const p = ex.payload as Record<string, unknown>
    if (!p) return
    this.overrides.set((p['overrides'] as Overrides | undefined) ?? {})
    this.harmony.set(harmonyOf(p))
    this.form.controls.harmony.setValue(this.harmony())
    if (typeof p['key'] === 'string') this.form.controls.key.setValue(p['key'])
    if (Array.isArray(p['chords'])) {
      this.chordEntries.set(
        (p['chords'] as ChordEntry[]).map((c) => ({ ...c, id: c.id ?? newEntryId() })),
      )
      this.syncDegreesValidity(this.degrees())
    }
    this.loadPatterns()

    if (typeof p['mode'] === 'string') {
      this.form.controls.mode.setValue(p['mode'])
    }
    if (Array.isArray(p['degrees'])) {
      const entries = p['degrees'] as DegreeEntry[]
      this.degrees.set(entries)
      this.syncDegreesValidity(entries)
    }
    if (typeof p['strummingPatternRef'] === 'string') {
      this.form.controls.strummingPatternRef.setValue(p['strummingPatternRef'])
      try {
        const pattern = await this.strummingPatternService.getById(p['strummingPatternRef'])
        this.selectedPattern.set(pattern)
      } catch {
        /* pattern may have been deleted */
      }
    }
  }

  private async loadPatterns(): Promise<void> {
    try {
      this.patterns.set(await this.strummingPatternService.getAll())
    } catch {
      /* variations can then only inherit */
    }
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      await Promise.all([this.fillTypeFields(ex), this.loadVariations(id)])
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  private async loadVariations(exerciseId: string): Promise<void> {
    try {
      this.variations.set(await this.variationService.getAll(exerciseId))
    } catch {
      /* keep empty */
    }
  }
}
