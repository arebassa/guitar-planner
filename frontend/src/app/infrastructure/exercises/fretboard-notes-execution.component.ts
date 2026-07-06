import {
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  EventEmitter,
  SimpleChanges,
  inject,
  signal,
  computed,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ProgressBar } from 'primeng/progressbar'
import { FretboardSvgComponent, type FretboardPosition } from '../shared/fretboard-svg.component'
import { CountdownTimerService } from '../shared/countdown-timer.service'

// Standard EADGBE tuning: open note index for each string (1=E4, 2=B3, 3=G3, 4=D3, 5=A2, 6=E2)
// Chromatic scale index: C=0, C#=1, D=2, D#=3, E=4, F=5, F#=6, G=7, G#=8, A=9, A#=10, B=11
const OPEN_NOTE_INDEX: Record<number, number> = { 1: 4, 2: 11, 3: 7, 4: 2, 5: 9, 6: 4 }
const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const ENHARMONIC: Record<string, string> = {
  'C#': 'C# / Db',
  'D#': 'D# / Eb',
  'F#': 'F# / Gb',
  'G#': 'G# / Ab',
  'A#': 'A# / Bb',
}

function noteAtPosition(string: number, fret: number): string {
  const open = OPEN_NOTE_INDEX[string] ?? 4
  return CHROMATIC[(open + fret) % 12]
}

function noteLabel(note: string): string {
  return ENHARMONIC[note] ?? note
}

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
  onWrongAnswer: 'auto_advance' | 'manual_advance' | 'block_until_correct'
}

interface Position {
  string: number
  fret: number
}

type ExecutionPhase = 'answering' | 'feedback' | 'results'
type AnswerFeedback = 'correct' | 'wrong' | null

interface SuccessCriteriaPayload {
  type: 'free' | 'bpm_target' | 'repetitions' | 'consecutive_repetitions' | 'checklist'
  count?: number
  bpm?: number
  content?: string | null
  items?: string[]
}

@Component({
  selector: 'app-fretboard-notes-execution',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, ProgressBar, FretboardSvgComponent],
  providers: [CountdownTimerService],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
        max-width: 640px;
        margin: 0 auto;
      }
      .counters {
        display: flex;
        gap: 16px;
        justify-content: center;
        flex-wrap: wrap;
      }
      .counter-chip {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 8px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        min-width: 70px;
      }
      .counter-label {
        font-size: 0.72rem;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .counter-value {
        font-size: 1.5rem;
        font-weight: 700;
        line-height: 1.2;
      }
      .counter-value.correct {
        color: var(--green-500);
      }
      .counter-value.wrong {
        color: var(--red-400);
      }
      .counter-value.streak {
        color: var(--primary-color);
      }
      .fretboard-wrap {
        display: flex;
        justify-content: center;
        overflow-x: auto;
      }
      .answer-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: center;
      }
      .answer-btn {
        padding: 10px 18px;
        border-radius: 8px;
        border: 2px solid var(--surface-border);
        background: var(--surface-ground);
        cursor: pointer;
        font-size: 0.95rem;
        font-weight: 600;
        transition:
          background 0.15s,
          border-color 0.15s;
        color: var(--text-color);
      }
      .answer-btn:hover:not(:disabled) {
        border-color: var(--primary-color);
      }
      .answer-btn.correct-answer {
        border-color: var(--green-500);
        background: color-mix(in srgb, var(--green-500) 15%, var(--surface-card));
        color: var(--green-500);
      }
      .answer-btn.wrong-answer {
        border-color: var(--red-400);
        background: color-mix(in srgb, var(--red-400) 15%, var(--surface-card));
        color: var(--red-400);
      }
      .answer-btn:disabled {
        opacity: 0.7;
        cursor: default;
      }
      .beat-indicator {
        display: flex;
        justify-content: center;
        align-items: center;
        height: 32px;
      }
      .beat-dot {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--surface-border);
        transition: background 0.1s;
      }
      .beat-dot.active {
        background: var(--primary-color);
        box-shadow: 0 0 8px var(--primary-color);
      }
      .results-card {
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        padding: 24px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        background: var(--surface-card);
      }
      .result-row {
        display: flex;
        justify-content: space-between;
        padding: 8px 0;
        border-bottom: 1px solid var(--surface-border);
        font-size: 0.95rem;
      }
      .result-row:last-of-type {
        border-bottom: none;
      }
      .result-value {
        font-weight: 700;
      }
      .criteria-section {
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        background: var(--surface-ground);
      }
      .criteria-met {
        color: var(--green-500);
        font-weight: 700;
      }
      .criteria-not-met {
        color: var(--red-400);
        font-weight: 700;
      }
      .free-criteria-html {
        font-size: 0.9rem;
        color: var(--text-color-secondary);
        margin: 8px 0 12px;
      }
      .free-criteria-actions {
        display: flex;
        gap: 8px;
      }
    `,
  ],
  template: `
    @if (phase() === 'results') {
      <!-- Results summary -->
      <div class="results-card">
        <h2 style="margin: 0; text-align: center">
          {{ 'exercise.fretboard_notes.execution.results_title' | translate }}
        </h2>
        <div>
          <div class="result-row">
            <span>{{ 'exercise.fretboard_notes.execution.correct_count' | translate }}</span>
            <span class="result-value" style="color: var(--green-500)">{{ correctCount() }}</span>
          </div>
          <div class="result-row">
            <span>{{ 'exercise.fretboard_notes.execution.wrong_count' | translate }}</span>
            <span class="result-value" style="color: var(--red-400)">{{ wrongCount() }}</span>
          </div>
          <div class="result-row">
            <span>{{ 'exercise.fretboard_notes.execution.accuracy' | translate }}</span>
            <span class="result-value">{{ accuracyPct() }}%</span>
          </div>
          <div class="result-row">
            <span>{{ 'exercise.fretboard_notes.execution.longest_streak' | translate }}</span>
            <span class="result-value" style="color: var(--primary-color)">{{
              longestStreak()
            }}</span>
          </div>
        </div>

        <!-- Success criterion evaluation -->
        @if (successCriteria) {
          <div class="criteria-section">
            @if (successCriteria.type === 'free') {
              <p class="free-criteria-html" [innerHTML]="successCriteria.content ?? ''"></p>
              <p style="font-size: 0.85rem; color: var(--text-color-secondary); margin: 0 0 12px">
                {{ 'exercise.fretboard_notes.execution.criteria_confirm' | translate }}
              </p>
              <div class="free-criteria-actions">
                <p-button
                  [label]="'exercise.fretboard_notes.execution.yes' | translate"
                  severity="success"
                  (onClick)="finishWithCriteria(true)"
                />
                <p-button
                  [outlined]="true"
                  [label]="'exercise.fretboard_notes.execution.no' | translate"
                  severity="secondary"
                  (onClick)="finishWithCriteria(false)"
                />
              </div>
            } @else if (autoEvaluatedCriteriaMet() !== null) {
              @if (autoEvaluatedCriteriaMet()) {
                <span class="criteria-met">
                  ✓ {{ 'exercise.fretboard_notes.execution.criteria_met' | translate }}
                </span>
              } @else {
                <span class="criteria-not-met">
                  ✗ {{ 'exercise.fretboard_notes.execution.criteria_not_met' | translate }}
                </span>
              }
              <div style="margin-top: 16px">
                <p-button
                  [label]="'exercise.fretboard_notes.execution.back_to_practice' | translate"
                  (onClick)="finishWithCriteria(autoEvaluatedCriteriaMet())"
                />
              </div>
            }
          </div>
        } @else {
          <p-button
            [label]="'exercise.fretboard_notes.execution.back_to_practice' | translate"
            (onClick)="finishWithCriteria(null)"
          />
        }
      </div>
    } @else {
      <!-- Counters -->
      <div class="counters">
        <div class="counter-chip">
          <span class="counter-label">
            {{ 'exercise.fretboard_notes.execution.correct_count' | translate }}
          </span>
          <span class="counter-value correct">{{ correctCount() }}</span>
        </div>
        <div class="counter-chip">
          <span class="counter-label">
            {{ 'exercise.fretboard_notes.execution.wrong_count' | translate }}
          </span>
          <span class="counter-value wrong">{{ wrongCount() }}</span>
        </div>
        <div class="counter-chip">
          <span class="counter-label">
            {{ 'exercise.fretboard_notes.execution.streak' | translate }}
          </span>
          <span class="counter-value streak">{{ currentStreak() }}</span>
        </div>
        <div class="counter-chip">
          <span class="counter-label">
            {{ 'exercise.fretboard_notes.execution.longest_streak' | translate }}
          </span>
          <span class="counter-value streak">{{ longestStreak() }}</span>
        </div>
      </div>

      <!-- Progress (if finite noteCount) -->
      @if (payload.noteCount !== null) {
        <p-progressbar [value]="progressPct()" [showValue]="false" styleClass="h-1" />
        <div style="text-align: center; font-size: 0.85rem; color: var(--text-color-secondary)">
          {{ correctCount() + wrongCount() }} / {{ payload.noteCount }}
        </div>
      }

      <!-- Timer -->
      @if (payload.timer.mode === 'countdown') {
        <p-progressbar [value]="countdownPct()" [showValue]="false" styleClass="h-2" />
      }
      @if (payload.timer.mode === 'metronome') {
        <div class="beat-indicator">
          <div [class]="'beat-dot' + (beatActive() ? ' active' : '')"></div>
        </div>
      }

      <!-- Fretboard SVG -->
      <div class="fretboard-wrap">
        <app-fretboard-svg
          [fretFrom]="payload.fretFrom"
          [fretTo]="payload.fretTo"
          [strings]="payload.strings"
          [highlightedPositions]="highlightPositions()"
          [highlightColor]="dotFill()"
          [showStringNames]="false"
          [openStringAsRing]="false"
        />
      </div>

      <!-- Answer buttons -->
      <div class="answer-grid">
        @for (note of answerButtons(); track note) {
          <button
            type="button"
            [class]="answerBtnClass(note)"
            [disabled]="isAnswerLocked(note)"
            (click)="onAnswer(note)"
          >
            {{ noteLabel(note) }}
          </button>
        }
      </div>

      <!-- Feedback action -->
      @if (phase() === 'feedback' && payload.onWrongAnswer === 'manual_advance') {
        <div style="text-align: center">
          <p-button
            [label]="'exercise.fretboard_notes.execution.next' | translate"
            (onClick)="advance()"
          />
        </div>
      }

      <!-- Finish button (always visible) -->
      <div style="text-align: center">
        <p-button
          [outlined]="true"
          severity="secondary"
          [label]="'exercise.fretboard_notes.execution.finish' | translate"
          (onClick)="endSession()"
        />
      </div>
    }
  `,
})
export class FretboardNotesExecutionComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) payload!: FretboardPayloadV1
  @Input() successCriteria: SuccessCriteriaPayload | null = null
  @Input() finishRequest = 0
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly countdownTimer = inject(CountdownTimerService)

  readonly phase = signal<ExecutionPhase>('answering')
  readonly correctCount = signal(0)
  readonly wrongCount = signal(0)
  readonly currentStreak = signal(0)
  readonly longestStreak = signal(0)
  readonly currentPosition = signal<Position | null>(null)
  readonly feedback = signal<AnswerFeedback>(null)
  readonly lastWrongNote = signal<string | null>(null)
  readonly beatActive = signal(false)
  readonly countdownRemaining = signal(0)

  private metronomeRef: ReturnType<typeof setInterval> | null = null
  private advanceTimeoutRef: ReturnType<typeof setTimeout> | null = null
  private countdownTotal = 0

  ngOnChanges(changes: SimpleChanges): void {
    const finishChange = changes['finishRequest']
    if (!finishChange || finishChange.firstChange) return
    this.finishFromShell()
  }

  readonly accuracyPct = computed(() => {
    const total = this.correctCount() + this.wrongCount()
    if (total === 0) return 0
    return Math.round((this.correctCount() / total) * 100)
  })

  readonly progressPct = computed(() => {
    const total = this.payload.noteCount
    if (!total) return 0
    return Math.round(((this.correctCount() + this.wrongCount()) / total) * 100)
  })

  readonly countdownPct = computed(() => {
    if (this.countdownTotal <= 0) return 100
    return Math.round((this.countdownRemaining() / this.countdownTotal) * 100)
  })

  readonly autoEvaluatedCriteriaMet = computed<boolean | null>(() => {
    const c = this.successCriteria
    if (!c) return null
    if (c.type === 'repetitions' && c.count !== undefined) {
      return this.correctCount() >= c.count
    }
    if (c.type === 'consecutive_repetitions' && c.count !== undefined) {
      return this.longestStreak() >= c.count
    }
    if (c.type === 'bpm_target') return null
    return null
  })

  readonly answerButtons = computed<string[]>(() => {
    const mode = this.payload.answerMode
    if (mode.mode === 'all_chromatic') return [...CHROMATIC]
    if (mode.mode === 'multiple_choice') {
      return this.buildMultipleChoiceOptions(mode.choiceCount)
    }
    return this.payload.allowedNotes
  })

  readonly dotFill = computed(() => {
    const fb = this.feedback()
    if (fb === 'correct') return 'var(--green-500)'
    if (fb === 'wrong') return 'var(--red-400)'
    return 'var(--primary-color)'
  })

  readonly highlightPositions = computed<FretboardPosition[]>(() => {
    const pos = this.currentPosition()
    return pos ? [{ string: pos.string, fret: pos.fret }] : []
  })

  ngOnInit(): void {
    this.pickNextPosition()
    this.startTimer()
  }

  ngOnDestroy(): void {
    this.clearTimers()
  }

  noteLabel(note: string): string {
    return noteLabel(note)
  }

  answerBtnClass(note: string): string {
    const fb = this.feedback()
    const pos = this.currentPosition()
    if (!fb || !pos) return 'answer-btn'
    const correctNote = noteAtPosition(pos.string, pos.fret)
    if (note === correctNote && fb === 'correct') return 'answer-btn correct-answer'
    if (note === correctNote && fb === 'wrong') return 'answer-btn correct-answer'
    if (note === this.lastWrongNote() && fb === 'wrong') return 'answer-btn wrong-answer'
    return 'answer-btn'
  }

  isAnswerLocked(note: string): boolean {
    if (this.phase() === 'feedback') {
      if (this.payload.onWrongAnswer === 'block_until_correct') {
        const pos = this.currentPosition()
        if (!pos) return true
        const correctNote = noteAtPosition(pos.string, pos.fret)
        return note !== correctNote
      }
      return true
    }
    return false
  }

  onAnswer(note: string): void {
    if (this.phase() !== 'answering') {
      if (this.payload.onWrongAnswer === 'block_until_correct' && this.phase() === 'feedback') {
        this.handleBlockUntilCorrect(note)
      }
      return
    }

    const pos = this.currentPosition()
    if (!pos) return
    const correctNote = noteAtPosition(pos.string, pos.fret)
    const isCorrect = note === correctNote

    this.clearTimers()

    if (isCorrect) {
      this.correctCount.update((n) => n + 1)
      this.currentStreak.update((n) => n + 1)
      this.longestStreak.update((n) => Math.max(n, this.currentStreak()))
      this.feedback.set('correct')
      this.phase.set('feedback')
      this.advanceTimeoutRef = setTimeout(() => this.advance(), 600)
    } else {
      this.wrongCount.update((n) => n + 1)
      this.currentStreak.set(0)
      this.lastWrongNote.set(note)
      this.feedback.set('wrong')

      if (this.payload.onWrongAnswer === 'auto_advance') {
        this.phase.set('feedback')
        this.advanceTimeoutRef = setTimeout(() => this.advance(), 800)
      } else if (this.payload.onWrongAnswer === 'manual_advance') {
        this.phase.set('feedback')
      } else {
        // block_until_correct — stay in answering, highlight wrong
        this.phase.set('feedback')
      }
    }
  }

  private handleBlockUntilCorrect(note: string): void {
    const pos = this.currentPosition()
    if (!pos) return
    const correctNote = noteAtPosition(pos.string, pos.fret)
    if (note === correctNote) {
      this.feedback.set('correct')
      this.advanceTimeoutRef = setTimeout(() => this.advance(), 400)
    }
  }

  advance(): void {
    this.feedback.set(null)
    this.lastWrongNote.set(null)

    const done =
      this.payload.noteCount !== null &&
      this.correctCount() + this.wrongCount() >= this.payload.noteCount

    if (done) {
      this.endSession()
      return
    }

    this.pickNextPosition()
    this.phase.set('answering')
    this.startTimer()
  }

  endSession(): void {
    this.clearTimers()
    this.phase.set('results')
  }

  finishWithCriteria(met: boolean | null): void {
    this.completed.emit(met)
  }

  private finishFromShell(): void {
    if (this.phase() === 'results') {
      this.finishWithCriteria(this.autoEvaluatedCriteriaMet())
      return
    }
    this.finishWithCriteria(null)
  }

  private pickNextPosition(): void {
    const { fretFrom, fretTo, strings, allowedNotes } = this.payload
    const candidates: Position[] = []

    for (const s of strings) {
      for (let f = fretFrom; f <= fretTo; f++) {
        const note = noteAtPosition(s, f)
        if (allowedNotes.includes(note)) {
          candidates.push({ string: s, fret: f })
        }
      }
    }

    if (candidates.length === 0) return
    const idx = Math.floor(Math.random() * candidates.length)
    this.currentPosition.set(candidates[idx])
  }

  private buildMultipleChoiceOptions(choiceCount: number): string[] {
    const pos = this.currentPosition()
    if (!pos) return [...CHROMATIC].slice(0, choiceCount)
    const correct = noteAtPosition(pos.string, pos.fret)
    const distractors = [...CHROMATIC].filter((n) => n !== correct)
    this.shuffleArray(distractors)
    const options = [correct, ...distractors.slice(0, choiceCount - 1)]
    this.shuffleArray(options)
    return options
  }

  private shuffleArray<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
  }

  private startTimer(): void {
    const timer = this.payload.timer
    if (timer.mode === 'countdown') {
      this.countdownTotal = timer.seconds
      this.countdownTimer.start(
        timer.seconds,
        (remaining) => this.countdownRemaining.set(remaining),
        () => {
          this.clearTimers()
          this.wrongCount.update((c) => c + 1)
          this.currentStreak.set(0)
          this.advance()
        },
      )
    } else if (timer.mode === 'metronome') {
      const ms = Math.round(60000 / timer.bpm)
      this.metronomeRef = setInterval(() => {
        this.beatActive.set(true)
        setTimeout(() => this.beatActive.set(false), 100)
        this.advance()
      }, ms)
    }
  }

  private clearTimers(): void {
    this.countdownTimer.stop()
    if (this.metronomeRef) {
      clearInterval(this.metronomeRef)
      this.metronomeRef = null
    }
    if (this.advanceTimeoutRef) {
      clearTimeout(this.advanceTimeoutRef)
      this.advanceTimeoutRef = null
    }
  }
}
