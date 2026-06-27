import {
  Component,
  Input,
  OnDestroy,
  OnInit,
  Output,
  EventEmitter,
  signal,
  computed,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ProgressBar } from 'primeng/progressbar'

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
const FRET_MARKERS = new Set([3, 5, 7, 9, 15, 17, 19, 21])
const DOUBLE_DOT_FRETS = new Set([12])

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
  imports: [FormsModule, TranslatePipe, Button, ProgressBar],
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
        <svg
          [attr.width]="svgWidth()"
          [attr.height]="svgHeight()"
          [attr.viewBox]="'0 0 ' + svgWidth() + ' ' + svgHeight()"
          style="display: block"
        >
          <!-- String lines -->
          @for (s of payload.strings; track s) {
            <line
              [attr.x1]="fretX(0)"
              [attr.y1]="stringY(s)"
              [attr.x2]="fretX(payload.fretTo - payload.fretFrom)"
              [attr.y2]="stringY(s)"
              stroke="var(--text-color-secondary)"
              stroke-width="1.5"
            />
          }

          <!-- Fret lines -->
          @for (fi of fretIndices(); track fi) {
            <line
              [attr.x1]="fretX(fi)"
              [attr.y1]="svgPadV"
              [attr.x2]="fretX(fi)"
              [attr.y2]="svgHeight() - svgPadV"
              stroke="var(--surface-border)"
              stroke-width="1"
            />
          }

          <!-- Fret markers -->
          @for (fi of fretIndices(); track fi) {
            @if (isMarkerFret(payload.fretFrom + fi) && !isDoubleDotFret(payload.fretFrom + fi)) {
              <circle
                [attr.cx]="fretMidX(fi)"
                [attr.cy]="svgHeight() / 2"
                r="5"
                fill="var(--surface-border)"
              />
            }
            @if (isDoubleDotFret(payload.fretFrom + fi)) {
              <circle
                [attr.cx]="fretMidX(fi)"
                [attr.cy]="svgHeight() / 2 - 10"
                r="5"
                fill="var(--surface-border)"
              />
              <circle
                [attr.cx]="fretMidX(fi)"
                [attr.cy]="svgHeight() / 2 + 10"
                r="5"
                fill="var(--surface-border)"
              />
            }
          }

          <!-- Fret numbers -->
          @for (fi of fretIndices(); track fi) {
            <text
              [attr.x]="fretMidX(fi)"
              [attr.y]="svgHeight() - 4"
              text-anchor="middle"
              font-size="10"
              fill="var(--text-color-secondary)"
            >
              {{ payload.fretFrom + fi }}
            </text>
          }

          <!-- Mystery note dot -->
          @if (currentPosition()) {
            <circle
              [attr.cx]="noteDotX()"
              [attr.cy]="stringY(currentPosition()!.string)"
              r="12"
              [attr.fill]="dotFill()"
              stroke="var(--surface-card)"
              stroke-width="2"
            />
          }
        </svg>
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
export class FretboardNotesExecutionComponent implements OnInit, OnDestroy {
  @Input({ required: true }) payload!: FretboardPayloadV1
  @Input() successCriteria: SuccessCriteriaPayload | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  readonly svgPadH = 40
  readonly svgPadV = 20
  readonly fretSpacing = 50
  readonly stringSpacing = 28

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

  private timerRef: ReturnType<typeof setInterval> | null = null
  private advanceTimeoutRef: ReturnType<typeof setTimeout> | null = null
  private countdownTotal = 0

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

  readonly svgWidth = computed(
    () => this.svgPadH * 2 + (this.payload.fretTo - this.payload.fretFrom) * this.fretSpacing,
  )

  readonly svgHeight = computed(
    () => this.svgPadV * 2 + this.stringSpacing * (this.payload.strings.length - 1) + 20,
  )

  readonly fretIndices = computed(() => {
    const count = this.payload.fretTo - this.payload.fretFrom + 1
    return Array.from({ length: count }, (_, i) => i)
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

  ngOnInit(): void {
    this.pickNextPosition()
    this.startTimer()
  }

  ngOnDestroy(): void {
    this.clearTimers()
  }

  fretX(fretIndex: number): number {
    return this.svgPadH + fretIndex * this.fretSpacing
  }

  fretMidX(fretIndex: number): number {
    return this.fretX(fretIndex) + this.fretSpacing / 2
  }

  stringY(stringNum: number): number {
    const sorted = [...this.payload.strings].sort((a, b) => a - b)
    const idx = sorted.indexOf(stringNum)
    return this.svgPadV + idx * this.stringSpacing
  }

  noteDotX(): number {
    const pos = this.currentPosition()
    if (!pos) return 0
    const fretIndex = pos.fret - this.payload.fretFrom
    return this.fretMidX(fretIndex)
  }

  isMarkerFret(fret: number): boolean {
    return FRET_MARKERS.has(fret)
  }

  isDoubleDotFret(fret: number): boolean {
    return DOUBLE_DOT_FRETS.has(fret)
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
      this.countdownRemaining.set(timer.seconds)
      this.timerRef = setInterval(() => {
        this.countdownRemaining.update((n) => {
          if (n <= 1) {
            this.clearTimers()
            this.wrongCount.update((c) => c + 1)
            this.currentStreak.set(0)
            this.advance()
            return 0
          }
          return n - 1
        })
      }, 1000)
    } else if (timer.mode === 'metronome') {
      const ms = Math.round(60000 / timer.bpm)
      this.timerRef = setInterval(() => {
        this.beatActive.set(true)
        setTimeout(() => this.beatActive.set(false), 100)
        this.advance()
      }, ms)
    }
  }

  private clearTimers(): void {
    if (this.timerRef) {
      clearInterval(this.timerRef)
      this.timerRef = null
    }
    if (this.advanceTimeoutRef) {
      clearTimeout(this.advanceTimeoutRef)
      this.advanceTimeoutRef = null
    }
  }
}
