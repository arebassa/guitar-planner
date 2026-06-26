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
import { InputNumber } from 'primeng/inputnumber'
import { SelectButton } from 'primeng/selectbutton'
import { ToggleSwitch } from 'primeng/toggleswitch'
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
import type { Exercise } from '../../../domain/exercise'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'

const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const NATURAL_NOTES = new Set(['C', 'D', 'E', 'F', 'G', 'A', 'B'])
const ENHARMONIC: Record<string, string> = {
  'C#': 'C# / Db',
  'D#': 'D# / Eb',
  'F#': 'F# / Gb',
  'G#': 'G# / Ab',
  'A#': 'A# / Bb',
}
const STRING_NOTES = ['E', 'B', 'G', 'D', 'A', 'E'] // string 1–6

type TimerMode = 'free' | 'countdown' | 'metronome'
type AnswerMode = 'pool_only' | 'all_chromatic' | 'multiple_choice'
type OnWrongAnswer = 'auto_advance' | 'manual_advance' | 'block_until_correct'

interface FretboardPayloadV1 {
  version: 1
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: string[]
  noteCount: number | null
  timer:
    | { mode: 'free' }
    | { mode: 'countdown'; seconds: number }
    | { mode: 'metronome'; bpm: number }
  answerMode:
    | { mode: 'pool_only' }
    | { mode: 'all_chromatic' }
    | { mode: 'multiple_choice'; choiceCount: number }
  onWrongAnswer: OnWrongAnswer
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
    InputNumber,
    SelectButton,
    ToggleSwitch,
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
      .field-row {
        display: flex;
        align-items: flex-start;
        gap: 16px;
        flex-wrap: wrap;
      }
      .toggle-group {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .toggle-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        padding: 8px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        cursor: pointer;
        transition:
          background 0.15s,
          border-color 0.15s;
        font-size: 0.95rem;
        font-weight: 600;
        min-width: 44px;
        line-height: 1.2;
      }
      .toggle-btn.active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, var(--surface-card));
        color: var(--primary-color);
      }
      .toggle-btn .sub {
        font-size: 0.7rem;
        font-weight: 400;
        color: var(--text-color-secondary);
      }
      .toggle-btn.active .sub {
        color: var(--primary-color);
      }
      .shortcuts {
        display: flex;
        gap: 8px;
        margin-top: 4px;
      }
      .note-count-row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .section-card {
        padding: 20px;
        border: 1px solid var(--surface-border);
        border-radius: 10px;
        background: var(--surface-card);
      }
      .section-title {
        font-size: 1rem;
        font-weight: 600;
        margin: 0 0 16px;
      }
      .config-grid {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .field-row {
          flex-direction: column;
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
            {{ 'exercise.fretboard_notes.new_title' | translate }}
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

    <!-- Loading -->
    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="300px" styleClass="w-full" />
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
        <!-- Common fields -->
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <!-- Fretboard config -->
        <p-card [header]="'exercise.fretboard_notes.section_config' | translate">
          <div class="config-grid">
            <!-- Fret window -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.fret_window' | translate }}</label>
              <div class="field-row">
                <div class="field">
                  <label for="fret-from">{{
                    'exercise.fretboard_notes.fret_from' | translate
                  }}</label>
                  <p-inputnumber
                    id="fret-from"
                    [formControl]="payloadForm.controls.fretFrom"
                    [showButtons]="true"
                    buttonLayout="stacked"
                    [min]="0"
                    [max]="22"
                    [step]="1"
                    [inputStyle]="{ width: '72px' }"
                    (ngModelChange)="isTouched.set(true)"
                  />
                </div>
                <div class="field">
                  <label for="fret-to">{{ 'exercise.fretboard_notes.fret_to' | translate }}</label>
                  <p-inputnumber
                    id="fret-to"
                    [formControl]="payloadForm.controls.fretTo"
                    [showButtons]="true"
                    buttonLayout="stacked"
                    [min]="0"
                    [max]="22"
                    [step]="1"
                    [inputStyle]="{ width: '72px' }"
                    (ngModelChange)="isTouched.set(true)"
                  />
                </div>
              </div>
              @if (fretRangeError()) {
                <p-message
                  severity="error"
                  [text]="'exercise.fretboard_notes.fret_error' | translate"
                />
              }
            </div>

            <!-- Strings -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.strings' | translate }}</label>
              <div class="toggle-group">
                @for (s of stringNumbers; track s) {
                  <button
                    type="button"
                    [class]="'toggle-btn' + (activeStrings().has(s) ? ' active' : '')"
                    (click)="toggleString(s)"
                  >
                    {{ s }}
                    <span class="sub">{{ stringNotes[s - 1] }}</span>
                  </button>
                }
              </div>
              @if (isTouched() && activeStrings().size === 0) {
                <p-message severity="error" text="Selecciona al menos una cuerda" />
              }
            </div>

            <!-- Allowed notes -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.allowed_notes' | translate }}</label>
              <div class="toggle-group">
                @for (note of allNotes; track note) {
                  <button
                    type="button"
                    [class]="'toggle-btn' + (allowedNotes().has(note) ? ' active' : '')"
                    (click)="toggleNote(note)"
                  >
                    {{ noteLabel(note) }}
                  </button>
                }
              </div>
              <div class="shortcuts">
                <p-button
                  [outlined]="true"
                  size="small"
                  [label]="'exercise.fretboard_notes.natural_only' | translate"
                  (onClick)="setNaturalNotes()"
                />
                <p-button
                  [outlined]="true"
                  size="small"
                  [label]="'exercise.fretboard_notes.all_notes' | translate"
                  (onClick)="setAllNotes()"
                />
              </div>
              @if (isTouched() && allowedNotes().size === 0) {
                <p-message severity="error" text="Selecciona al menos una nota" />
              }
            </div>

            <!-- Note count -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.note_count' | translate }}</label>
              <div class="note-count-row">
                <p-inputnumber
                  id="note-count"
                  [formControl]="payloadForm.controls.noteCount"
                  [showButtons]="true"
                  buttonLayout="stacked"
                  [min]="1"
                  [step]="1"
                  [inputStyle]="{ width: '80px' }"
                  [disabled]="infiniteValue"
                />
                <p-toggleswitch
                  [ngModel]="infiniteValue"
                  (onChange)="setInfinite($event.checked)"
                />
                <span style="font-size: 0.9rem">{{
                  'exercise.fretboard_notes.infinite' | translate
                }}</span>
              </div>
            </div>

            <!-- Timer mode -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.timer_mode' | translate }}</label>
              <p-selectbutton
                [options]="timerOptions"
                [formControl]="payloadForm.controls.timerMode"
                optionLabel="label"
                optionValue="value"
              />
              @if (payloadForm.controls.timerMode.value === 'countdown') {
                <div class="field" style="margin-top: 8px">
                  <label for="timer-seconds">{{
                    'exercise.fretboard_notes.seconds' | translate
                  }}</label>
                  <p-inputnumber
                    id="timer-seconds"
                    [formControl]="payloadForm.controls.timerSeconds"
                    [showButtons]="true"
                    buttonLayout="stacked"
                    [min]="1"
                    [step]="5"
                    suffix=" s"
                    [inputStyle]="{ width: '80px' }"
                  />
                </div>
              }
              @if (payloadForm.controls.timerMode.value === 'metronome') {
                <div class="field" style="margin-top: 8px">
                  <label for="timer-bpm">BPM</label>
                  <p-inputnumber
                    id="timer-bpm"
                    [formControl]="payloadForm.controls.timerBpm"
                    [showButtons]="true"
                    buttonLayout="stacked"
                    [min]="20"
                    [max]="300"
                    [step]="5"
                    suffix=" bpm"
                    [inputStyle]="{ width: '134px' }"
                  />
                </div>
              }
            </div>

            <!-- Answer mode -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.answer_mode' | translate }}</label>
              <p-selectbutton
                [options]="answerOptions"
                [formControl]="payloadForm.controls.answerMode"
                optionLabel="label"
                optionValue="value"
              />
              @if (payloadForm.controls.answerMode.value === 'multiple_choice') {
                <div class="field" style="margin-top: 8px">
                  <label for="choice-count">{{
                    'exercise.fretboard_notes.choice_count' | translate
                  }}</label>
                  <p-inputnumber
                    id="choice-count"
                    [formControl]="payloadForm.controls.choiceCount"
                    [showButtons]="true"
                    buttonLayout="stacked"
                    [min]="2"
                    [max]="12"
                    [step]="1"
                    [inputStyle]="{ width: '72px' }"
                  />
                </div>
              }
            </div>

            <!-- On wrong answer -->
            <div class="field">
              <label>{{ 'exercise.fretboard_notes.on_wrong_answer' | translate }}</label>
              <p-selectbutton
                [options]="wrongAnswerOptions"
                [formControl]="payloadForm.controls.onWrongAnswer"
                optionLabel="label"
                optionValue="value"
              />
            </div>
          </div>
        </p-card>
      </div>
    }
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
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  readonly activeStrings = signal<Set<number>>(new Set([1, 2, 3, 4, 5, 6]))
  readonly allowedNotes = signal<Set<string>>(new Set(['C', 'D', 'E', 'F', 'G', 'A', 'B']))

  infiniteValue = false

  readonly allNotes = CHROMATIC_NOTES
  readonly stringNumbers = [1, 2, 3, 4, 5, 6]
  readonly stringNotes = STRING_NOTES

  form = new FormGroup({
    ...createBaseExerciseFormControls(),
  })

  payloadForm = new FormGroup({
    fretFrom: new FormControl(0, { nonNullable: true }),
    fretTo: new FormControl(12, { nonNullable: true }),
    noteCount: new FormControl<number | null>(20),
    timerMode: new FormControl<TimerMode>('free', { nonNullable: true }),
    timerSeconds: new FormControl<number | null>(30),
    timerBpm: new FormControl<number | null>(80),
    answerMode: new FormControl<AnswerMode>('pool_only', { nonNullable: true }),
    choiceCount: new FormControl<number | null>(4),
    onWrongAnswer: new FormControl<OnWrongAnswer>('auto_advance', { nonNullable: true }),
  })

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly timerOptions = [
    { value: 'free' as TimerMode, label: '' },
    { value: 'countdown' as TimerMode, label: '' },
    { value: 'metronome' as TimerMode, label: '' },
  ]

  readonly answerOptions = [
    { value: 'pool_only' as AnswerMode, label: '' },
    { value: 'all_chromatic' as AnswerMode, label: '' },
    { value: 'multiple_choice' as AnswerMode, label: '' },
  ]

  readonly wrongAnswerOptions = [
    { value: 'auto_advance' as OnWrongAnswer, label: '' },
    { value: 'manual_advance' as OnWrongAnswer, label: '' },
    { value: 'block_until_correct' as OnWrongAnswer, label: '' },
  ]

  readonly fretRangeError = computed(() => {
    const from = this.payloadForm.controls.fretFrom.value
    const to = this.payloadForm.controls.fretTo.value
    return from >= to
  })

  readonly canSave = computed(() => {
    if (this.form.invalid) return false
    if (this.fretRangeError()) return false
    if (this.activeStrings().size === 0) return false
    if (this.allowedNotes().size === 0) return false
    return true
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const v = this.formValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (v.difficulty === null || v.difficulty === undefined) {
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    }
    if (!v.categoryIds?.length) {
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    }
    return items
  })

  constructor() {
    this.initTranslations()
  }

  private initTranslations(): void {
    this.timerOptions[0].label = this.t.instant('exercise.fretboard_notes.timer_free')
    this.timerOptions[1].label = this.t.instant('exercise.fretboard_notes.timer_countdown')
    this.timerOptions[2].label = this.t.instant('exercise.fretboard_notes.timer_metronome')
    this.answerOptions[0].label = this.t.instant('exercise.fretboard_notes.answer_pool_only')
    this.answerOptions[1].label = this.t.instant('exercise.fretboard_notes.answer_all_chromatic')
    this.answerOptions[2].label = this.t.instant('exercise.fretboard_notes.answer_multiple_choice')
    this.wrongAnswerOptions[0].label = this.t.instant('exercise.fretboard_notes.wrong_auto_advance')
    this.wrongAnswerOptions[1].label = this.t.instant(
      'exercise.fretboard_notes.wrong_manual_advance',
    )
    this.wrongAnswerOptions[2].label = this.t.instant('exercise.fretboard_notes.wrong_block')
  }

  async ngOnInit(): Promise<void> {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillPayloadForm(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) await this.loadExercise(id)
    }
  }

  noteLabel(note: string): string {
    return ENHARMONIC[note] ?? note
  }

  toggleString(s: number): void {
    this.isTouched.set(true)
    this.activeStrings.update((set) => {
      const next = new Set(set)
      if (next.has(s)) next.delete(s)
      else next.add(s)
      return next
    })
  }

  toggleNote(note: string): void {
    this.isTouched.set(true)
    this.allowedNotes.update((set) => {
      const next = new Set(set)
      if (next.has(note)) next.delete(note)
      else next.add(note)
      return next
    })
  }

  setNaturalNotes(): void {
    this.allowedNotes.set(new Set(NATURAL_NOTES))
  }

  setAllNotes(): void {
    this.allowedNotes.set(new Set(CHROMATIC_NOTES))
  }

  setInfinite(infinite: boolean): void {
    this.infiniteValue = infinite
    this.onInfiniteChange(infinite)
  }

  onInfiniteChange(infinite: boolean): void {
    if (infinite) {
      this.payloadForm.controls.noteCount.setValue(null)
      this.payloadForm.controls.noteCount.disable()
    } else {
      this.payloadForm.controls.noteCount.enable()
      this.payloadForm.controls.noteCount.setValue(20)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/exercises'])
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const payload = this.buildPayload()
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
      this.router.navigate(['/exercises'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise.save_error'),
      })
    }
  }

  private buildPayload(): Record<string, unknown> {
    const f = this.payloadForm.getRawValue()
    const timer =
      f.timerMode === 'countdown'
        ? { mode: 'countdown' as const, seconds: f.timerSeconds ?? 30 }
        : f.timerMode === 'metronome'
          ? { mode: 'metronome' as const, bpm: f.timerBpm ?? 80 }
          : { mode: 'free' as const }

    const answerMode =
      f.answerMode === 'multiple_choice'
        ? { mode: 'multiple_choice' as const, choiceCount: f.choiceCount ?? 4 }
        : f.answerMode === 'all_chromatic'
          ? { mode: 'all_chromatic' as const }
          : { mode: 'pool_only' as const }

    return {
      version: 1,
      fretFrom: f.fretFrom,
      fretTo: f.fretTo,
      strings: [...this.activeStrings()].sort((a, b) => a - b),
      allowedNotes: CHROMATIC_NOTES.filter((n) => this.allowedNotes().has(n)),
      noteCount: f.noteCount,
      timer,
      answerMode,
      onWrongAnswer: f.onWrongAnswer,
    }
  }

  private fillPayloadForm(ex: Exercise): void {
    const p = ex.payload as unknown as FretboardPayloadV1 | undefined
    if (!p || p.version !== 1) return

    this.payloadForm.controls.fretFrom.setValue(p.fretFrom)
    this.payloadForm.controls.fretTo.setValue(p.fretTo)
    this.activeStrings.set(new Set(p.strings))
    this.allowedNotes.set(new Set(p.allowedNotes))

    if (p.noteCount === null) {
      this.infiniteValue = true
      this.payloadForm.controls.noteCount.setValue(null)
      this.payloadForm.controls.noteCount.disable()
    } else {
      this.payloadForm.controls.noteCount.setValue(p.noteCount)
    }

    this.payloadForm.controls.timerMode.setValue(p.timer.mode)
    if (p.timer.mode === 'countdown') {
      this.payloadForm.controls.timerSeconds.setValue(p.timer.seconds)
    } else if (p.timer.mode === 'metronome') {
      this.payloadForm.controls.timerBpm.setValue(p.timer.bpm)
    }

    this.payloadForm.controls.answerMode.setValue(p.answerMode.mode)
    if (p.answerMode.mode === 'multiple_choice') {
      this.payloadForm.controls.choiceCount.setValue(p.answerMode.choiceCount)
    }

    this.payloadForm.controls.onWrongAnswer.setValue(p.onWrongAnswer)
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      this.fillPayloadForm(ex)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
