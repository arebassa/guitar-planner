import type { QuestionAnswer } from '../../domain/exercise-type'
import {
  Component,
  Input,
  OnDestroy,
  Output,
  EventEmitter,
  inject,
  signal,
  computed,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ProgressBar } from 'primeng/progressbar'
import { FretboardPickerComponent } from '../shared/fretboard-picker.component'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import { CountdownTimerService } from '../shared/countdown-timer.service'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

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
    | { mode: 'beat_pulse'; bpm: number }
  answerMode:
    | { mode: 'pool_only' }
    | { mode: 'all_chromatic' }
    | { mode: 'multiple_choice'; choiceCount: number }
  onWrongAnswer: 'auto_advance' | 'manual_advance' | 'block_until_correct'
  endCondition?: 'time' | 'count' | 'first' | 'free'
  onTimeUp?: 'continue' | 'stop'
  visibleFrets?: { from: number; to: number }
  positions?: Position[]
  questionMode?: 'recognition' | 'location' | 'locate_all'
  checkMode?: 'on_confirm' | 'immediate'
}

interface Position {
  string: number
  fret: number
}

type ExecutionPhase = 'answering' | 'feedback' | 'results'
type AnswerFeedback = 'correct' | 'wrong' | null

/** Unique enough for one player; `crypto.randomUUID` is missing over plain HTTP. */
const newAnswerId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

@Component({
  selector: 'app-fretboard-notes-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    ProgressBar,
    FretboardSvgComponent,
    FretboardPickerComponent,
  ],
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
        color: var(--success-color);
      }
      .counter-value.wrong {
        color: var(--danger-color);
      }
      .counter-value.streak {
        color: var(--primary-color);
      }
      .fretboard-wrap {
        display: flex;
        justify-content: center;
        overflow-x: auto;
      }
      .location-question {
        margin: 0;
        text-align: center;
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
        border-color: var(--success-color);
        background: color-mix(in srgb, var(--success-color) 15%, var(--surface-card));
        color: var(--success-color);
      }
      .answer-btn.wrong-answer {
        border-color: var(--danger-color);
        background: color-mix(in srgb, var(--danger-color) 15%, var(--surface-card));
        color: var(--danger-color);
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
            <span class="result-value" style="color: var(--success-color)">{{
              correctCount()
            }}</span>
          </div>
          <div class="result-row">
            <span>{{ 'exercise.fretboard_notes.execution.wrong_count' | translate }}</span>
            <span class="result-value" style="color: var(--danger-color)">{{ wrongCount() }}</span>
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
      @if (questionLimit() !== null) {
        <p-progressbar [value]="progressPct()" [showValue]="false" styleClass="h-1" />
        <div style="text-align: center; font-size: 0.85rem; color: var(--text-color-secondary)">
          {{ settledCount() }} / {{ questionLimit() }}
        </div>
      }

      <!-- Timer -->
      @if (typedPayload.timer.mode === 'countdown') {
        <p-progressbar [value]="countdownPct()" [showValue]="false" styleClass="h-2" />
      }
      @if (typedPayload.timer.mode === 'beat_pulse') {
        <div class="beat-indicator">
          <div [class]="'beat-dot' + (beatActive() ? ' active' : '')"></div>
        </div>
      }

      @if (isLocateAll) {
        @if (currentPosition()) {
          <h3 class="location-question" data-testid="location-question">
            {{
              'exercise.fretboard_notes.execution.find_all'
                | translate
                  : {
                      note: askedNote(),
                      strings: zoneStrings(),
                      from: visibleRange().from,
                      to: visibleRange().to,
                    }
            }}
          </h3>
        }
        <app-fretboard-picker
          [bare]="true"
          [mode]="isNeckLocked() ? 'readonly' : 'single'"
          [firstFret]="visibleRange().from"
          [lastFret]="visibleRange().to"
          [positions]="solution()"
          [wrong]="wrongPick()"
          [missed]="missed()"
          (positionsChange)="onToggle($event)"
        />
        @if (!isImmediate && !isNeckLocked()) {
          <div style="text-align: center">
            <p-button
              data-testid="confirm-picks"
              [label]="'exercise.fretboard_notes.execution.confirm' | translate"
              [disabled]="picks().length === 0"
              (onClick)="confirmPicks()"
            />
          </div>
        }
      } @else if (isLocation) {
        @if (currentPosition(); as asked) {
          <h3 class="location-question" data-testid="location-question">
            {{
              'exercise.fretboard_notes.execution.find'
                | translate
                  : {
                      note: askedNote(),
                      string: asked.string,
                      from: visibleRange().from,
                      to: visibleRange().to,
                    }
            }}
          </h3>
        }
        <app-fretboard-picker
          [bare]="true"
          [mode]="isNeckLocked() ? 'readonly' : 'single'"
          [firstFret]="visibleRange().from"
          [lastFret]="visibleRange().to"
          [onlyString]="currentPosition()?.string ?? null"
          [positions]="solution()"
          [wrong]="wrongPick()"
          (positionsChange)="onPick($event)"
        />
      } @else {
        <!-- Fretboard SVG -->
        <div class="fretboard-wrap">
          <app-fretboard-svg
            [fretFrom]="typedPayload.visibleFrets?.from ?? typedPayload.fretFrom"
            [fretTo]="typedPayload.visibleFrets?.to ?? typedPayload.fretTo"
            [strings]="typedPayload.visibleFrets ? allStrings : typedPayload.strings"
            [markers]="markers()"
            [maximized]="maximized"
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
      }

      @if (phase() === 'answering') {
        <div style="text-align: center">
          <p-button
            data-testid="skip-question"
            severity="secondary"
            [text]="true"
            [label]="'exercise.fretboard_notes.execution.skip_question' | translate"
            (onClick)="skipQuestion()"
          />
        </div>
      }

      <!-- Feedback action -->
      @if (phase() === 'feedback' && typedPayload.onWrongAnswer === 'manual_advance') {
        <div style="text-align: center">
          <p-button
            [label]="'exercise.fretboard_notes.execution.next' | translate"
            (onClick)="advance()"
          />
        </div>
      }
    }
  `,
})
export class FretboardNotesExecutionComponent implements ExerciseExecutionComponent, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  /** `payload` typed to its actual shape — the interface only guarantees
   *  `Record<string, unknown>` since every execution component's payload
   *  shape differs. */
  get typedPayload(): FretboardPayloadV1 {
    return this.payload as unknown as FretboardPayloadV1
  }

  private readonly countdownTimer = inject(CountdownTimerService)
  readonly allStrings = [1, 2, 3, 4, 5, 6]

  @Output() readonly sessionEnded = new EventEmitter<void>()
  /** In location mode, the position picked wrongly and the right ones, once answered. */
  readonly wrongPick = signal<Position[]>([])
  readonly solution = signal<Position[]>([])
  @Output() readonly answered = new EventEmitter<QuestionAnswer>()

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

  private beatPulseRef: ReturnType<typeof setInterval> | null = null
  private beatFlashRef: ReturnType<typeof setTimeout> | null = null
  private paused = false
  /** An advance that was waiting for its feedback delay when pause() came. */
  private advanceHeld = false
  private advanceTimeoutRef: ReturnType<typeof setTimeout> | null = null
  private countdownTotal = 0
  /** The question on screen that has not been settled yet. */
  private open: { number: number; shownAt: number; pausedMs: number } | null = null
  private pausedAt = 0
  private asked = 0
  readonly skippedCount = signal(0)

  readonly accuracyPct = computed(() => {
    const total = this.correctCount() + this.wrongCount()
    if (total === 0) return 0
    return Math.round((this.correctCount() / total) * 100)
  })

  readonly progressPct = computed(() => {
    const total = this.questionLimit()
    if (!total) return 0
    return Math.round((this.settledCount() / total) * 100)
  })

  readonly settledCount = computed(
    () => this.correctCount() + this.wrongCount() + this.skippedCount(),
  )

  readonly countdownPct = computed(() => {
    if (this.countdownTotal <= 0) return 100
    return Math.round((this.countdownRemaining() / this.countdownTotal) * 100)
  })

  readonly answerButtons = computed<string[]>(() => {
    const mode = this.typedPayload.answerMode
    if (mode.mode === 'all_chromatic') return [...CHROMATIC]
    if (mode.mode === 'multiple_choice') {
      return this.buildMultipleChoiceOptions(mode.choiceCount)
    }
    return this.typedPayload.allowedNotes
  })

  readonly dotColor = computed(() => {
    const fb = this.feedback()
    if (fb === 'correct') return 'var(--success-color)'
    if (fb === 'wrong') return 'var(--danger-color)'
    return 'var(--primary-color)'
  })

  readonly markers = computed<FretboardMarker[]>(() => {
    const pos = this.currentPosition()
    return pos ? [{ string: pos.string, fret: pos.fret, color: this.dotColor() }] : []
  })

  ngOnDestroy(): void {
    this.closeOpenQuestion()
    this.clearTimers()
  }

  start(): void {
    this.clearTimers()
    this.paused = false
    this.closeOpenQuestion()
    this.bag = []
    this.pickNextPosition()
    this.startTimer()
  }

  noteLabel(note: string): string {
    return noteLabel(note)
  }

  get isLocation(): boolean {
    return this.typedPayload.questionMode === 'location'
  }

  get isLocateAll(): boolean {
    return this.typedPayload.questionMode === 'locate_all'
  }

  get isImmediate(): boolean {
    return this.typedPayload.checkMode === 'immediate'
  }

  /** locate_all: what is chosen so far, and what was left out once corrected. */
  readonly picks = signal<Position[]>([])
  readonly missed = signal<Position[]>([])

  /** Right positions of the note asked in locate_all. */
  private allTargets(): Position[] {
    const asked = this.currentPosition()
    if (!asked) return []
    const note = noteAtPosition(asked.string, asked.fret)
    return this.eligiblePositions().filter((p) => noteAtPosition(p.string, p.fret) === note)
  }

  private split(picks: Position[]): Record<'hits' | 'wrong' | 'missed', Position[]> {
    const targets = this.allTargets()
    const among = (list: Position[], p: Position) =>
      list.some((o) => o.string === p.string && o.fret === p.fret)
    return {
      hits: picks.filter((p) => among(targets, p)),
      wrong: picks.filter((p) => !among(targets, p)),
      missed: targets.filter((p) => !among(picks, p)),
    }
  }

  onToggle(picked: Position[]): void {
    const cell = picked[0]
    if (!cell || this.paused || this.isNeckLocked()) return
    const same = (p: Position) => p.string === cell.string && p.fret === cell.fret
    const chosen = this.picks().some(same)
    if (this.isImmediate) {
      // Each choice is corrected on the spot, so none can be taken back.
      if (chosen) return
      this.picks.update((all) => [...all, cell])
      const { hits, wrong, missed } = this.split(this.picks())
      this.solution.set(hits)
      this.wrongPick.set(wrong)
      if (missed.length === 0) this.closeAll()
      return
    }
    this.picks.update((all) => (chosen ? all.filter((p) => !same(p)) : [...all, cell]))
    // Correcting under block_until_correct: the marks of the last try go away.
    this.solution.set(this.picks())
    this.wrongPick.set([])
    this.missed.set([])
  }

  confirmPicks(): void {
    if (this.paused || this.isNeckLocked() || this.picks().length === 0) return
    this.closeAll()
  }

  private closeAll(): void {
    const { hits, wrong, missed } = this.split(this.picks())
    const right = wrong.length === 0 && missed.length === 0
    this.solution.set(hits)
    this.wrongPick.set(wrong)
    // Under block_until_correct the missed ones stay hidden, to be found.
    const retry = !this.isImmediate && this.typedPayload.onWrongAnswer === 'block_until_correct'
    this.missed.set(retry ? [] : missed)

    if (this.phase() !== 'answering') {
      // A later try of a blocked question: it was already counted and recorded.
      if (right) {
        this.feedback.set('correct')
        this.scheduleAdvance(800)
      }
      return
    }
    this.settle(right ? 'correct' : 'wrong', null)
    this.clearTimers()
    if (right) {
      this.correctCount.update((n) => n + 1)
      this.currentStreak.update((n) => n + 1)
      this.longestStreak.update((n) => Math.max(n, this.currentStreak()))
    } else {
      this.wrongCount.update((n) => n + 1)
      this.currentStreak.set(0)
    }
    this.feedback.set(right ? 'correct' : 'wrong')
    this.phase.set('feedback')
    // In immediate mode the question only closes once everything has been found.
    if (right || this.isImmediate) this.scheduleAdvance(800)
    else if (this.typedPayload.onWrongAnswer === 'auto_advance') this.scheduleAdvance(1500)
  }

  zoneStrings(): string {
    return [...this.typedPayload.strings].sort((a, b) => a - b).join(', ')
  }

  askedNote(): string {
    const position = this.currentPosition()
    return position ? noteLabel(noteAtPosition(position.string, position.fret)) : ''
  }

  visibleRange(): { from: number; to: number } {
    const { visibleFrets, fretFrom, fretTo } = this.typedPayload
    return visibleFrets ?? { from: fretFrom, to: fretTo }
  }

  isNeckLocked(): boolean {
    if (this.phase() !== 'feedback') return false
    if (this.isLocateAll && this.isImmediate) return true
    return (
      this.typedPayload.onWrongAnswer !== 'block_until_correct' || this.feedback() === 'correct'
    )
  }

  onPick(picked: Position[]): void {
    const position = picked[0]
    if (position) this.onAnswer(noteAtPosition(position.string, position.fret), position)
  }

  /** Positions of the zone with the asked note on the asked string. */
  private targets(): Position[] {
    const asked = this.currentPosition()
    if (!asked) return []
    const note = noteAtPosition(asked.string, asked.fret)
    return this.eligiblePositions().filter(
      (p) => p.string === asked.string && noteAtPosition(p.string, p.fret) === note,
    )
  }

  private isRight(note: string, picked: Position | undefined): boolean {
    const asked = this.currentPosition()!
    if (picked) {
      return this.targets().some((p) => p.string === picked.string && p.fret === picked.fret)
    }
    return note === noteAtPosition(asked.string, asked.fret)
  }

  private showPick(picked: Position | undefined, right: boolean): void {
    if (!picked) return
    this.solution.set(right ? [picked] : this.targets())
    this.wrongPick.set(right ? [] : [picked])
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
      if (this.typedPayload.onWrongAnswer === 'block_until_correct') {
        const pos = this.currentPosition()
        if (!pos) return true
        const correctNote = noteAtPosition(pos.string, pos.fret)
        return note !== correctNote
      }
      return true
    }
    return false
  }

  pause(): void {
    if (this.paused) return
    this.paused = true
    this.pausedAt = performance.now()
    this.countdownTimer.pause()
    this.clearBeatPulse()
    if (this.advanceTimeoutRef) {
      clearTimeout(this.advanceTimeoutRef)
      this.advanceTimeoutRef = null
      this.advanceHeld = true
    }
  }

  resume(): void {
    if (!this.paused) return
    this.paused = false
    if (this.open) this.open.pausedMs += performance.now() - this.pausedAt
    this.countdownTimer.resume()
    if (this.advanceHeld) {
      this.advanceHeld = false
      this.scheduleAdvance(600)
    } else if (this.phase() === 'answering' && this.typedPayload.timer.mode === 'beat_pulse') {
      this.startTimer()
    }
  }

  isPaused(): boolean {
    return this.paused
  }

  onAnswer(note: string, picked?: Position): void {
    if (this.paused) return
    if (this.phase() !== 'answering') {
      if (
        this.typedPayload.onWrongAnswer === 'block_until_correct' &&
        this.phase() === 'feedback'
      ) {
        this.handleBlockUntilCorrect(note, picked)
      }
      return
    }

    const pos = this.currentPosition()
    if (!pos) return
    const isCorrect = this.isRight(note, picked)
    this.showPick(picked, isCorrect)
    // Recorded on the position picked when it is one of the right ones.
    if (picked && isCorrect) this.currentPosition.set(picked)

    this.settle(isCorrect ? 'correct' : 'wrong', note, picked)
    this.clearTimers()

    if (isCorrect) {
      this.correctCount.update((n) => n + 1)
      this.currentStreak.update((n) => n + 1)
      this.longestStreak.update((n) => Math.max(n, this.currentStreak()))
      this.feedback.set('correct')
      this.phase.set('feedback')
      this.scheduleAdvance(600)
    } else {
      this.wrongCount.update((n) => n + 1)
      this.currentStreak.set(0)
      this.lastWrongNote.set(note)
      this.feedback.set('wrong')

      if (this.typedPayload.onWrongAnswer === 'auto_advance') {
        this.phase.set('feedback')
        this.scheduleAdvance(800)
      } else if (this.typedPayload.onWrongAnswer === 'manual_advance') {
        this.phase.set('feedback')
      } else {
        // block_until_correct — stay in answering, highlight wrong
        this.phase.set('feedback')
      }
    }
  }

  private handleBlockUntilCorrect(note: string, picked?: Position): void {
    if (!this.currentPosition() || this.feedback() === 'correct') return
    if (this.isRight(note, picked)) {
      this.showPick(picked, true)
      this.feedback.set('correct')
      this.scheduleAdvance(400)
    }
  }

  private scheduleAdvance(delayMs: number): void {
    this.advanceTimeoutRef = setTimeout(() => this.advance(), delayMs)
  }

  advance(): void {
    if (this.paused) return
    this.clearTimers()
    this.feedback.set(null)
    this.lastWrongNote.set(null)

    const limit = this.questionLimit()
    const done = limit !== null && this.settledCount() >= limit

    if (done) {
      this.endSession()
      return
    }

    this.pickNextPosition()
    this.phase.set('answering')
    this.startTimer()
  }

  /** `noteCount` only ends the exercise when the end condition counts questions. */
  questionLimit(): number | null {
    const { endCondition, noteCount } = this.typedPayload
    return endCondition === 'time' || endCondition === 'free' ? null : noteCount
  }

  timeExpired(): void {
    const { endCondition, onTimeUp } = this.typedPayload
    const endsByTime = endCondition === 'time' || endCondition === 'first'
    // Before start() there is no question yet: nothing to end.
    if (!endsByTime || onTimeUp === 'continue' || !this.currentPosition()) return
    if (this.phase() !== 'results') this.endSession()
  }

  skipQuestion(): void {
    if (this.paused || this.phase() !== 'answering' || !this.open) return
    this.settle('skipped', null)
    this.skippedCount.update((n) => n + 1)
    this.currentStreak.set(0)
    this.advance()
  }

  closeOpenQuestion(): void {
    this.settle('interrupted', null)
  }

  /** Records the open question once; later corrections of it are not recorded. */
  private settle(
    outcome: QuestionAnswer['outcome'],
    answerNote: string | null,
    picked?: Position,
  ): void {
    const question = this.open
    const position = this.currentPosition()
    if (!question || !position) return
    this.open = null
    const now = this.paused ? this.pausedAt : performance.now()
    const all = this.isLocateAll ? this.split(this.picks()) : null
    // Interrupted or skipped questions keep what had been chosen.
    const chosenNothing = outcome !== 'correct' && outcome !== 'wrong'
    this.answered.emit({
      id: newAnswerId(),
      mode: this.typedPayload.questionMode ?? 'recognition',
      questionNumber: question.number,
      string: all ? null : position.string,
      fret: all ? null : position.fret,
      expectedNote: noteAtPosition(position.string, position.fret),
      answerNote,
      answerString: picked?.string ?? null,
      answerFret: picked?.fret ?? null,
      outcome,
      positions: all,
      responseTimeMs: chosenNothing ? null : Math.round(now - question.shownAt - question.pausedMs),
      limitMs: this.limitMs(),
    })
  }

  private limitMs(): number | null {
    const timer = this.typedPayload.timer
    if (timer.mode === 'countdown') return timer.seconds * 1000
    return timer.mode === 'beat_pulse' ? Math.round(60000 / timer.bpm) : null
  }

  private endSession(): void {
    this.closeOpenQuestion()
    this.clearTimers()
    this.phase.set('results')
    this.sessionEnded.emit()
  }

  /** First call (from "answering"/"feedback") shows the results summary;
   *  called again from there (shared shell's "Terminar" is still the only
   *  way to advance past it) actually completes the exercise. */
  finish(): void {
    if (this.phase() === 'results') {
      this.completed.emit(null)
    } else {
      this.endSession()
    }
  }

  /** Positions not asked yet in this round: every one comes up before any repeats. */
  private bag: Position[] = []

  /** Resolved by the API when the Practice was generated (ADR-0081); Practices
   *  generated earlier only carry the rectangle. */
  private eligiblePositions(): Position[] {
    const { positions, fretFrom, fretTo, strings, allowedNotes } = this.typedPayload
    if (positions) return positions
    return strings.flatMap((string) =>
      Array.from({ length: fretTo - fretFrom + 1 }, (_, i) => ({
        string,
        fret: fretFrom + i,
      })).filter((p) => allowedNotes.includes(noteAtPosition(p.string, p.fret))),
    )
  }

  /** Finding a note asks once per string and note, however many positions answer it. */
  private questions(): Position[] {
    const positions = this.eligiblePositions()
    if (!this.isLocation && !this.isLocateAll) return positions.slice()
    return [...new Map(positions.map((p) => [this.questionKey(p), p])).values()]
  }

  /** What makes two positions the same question: finding every position of a note
   *  asks about the note, finding it on a string adds the string. */
  private questionKey({ string, fret }: Position): string {
    if (this.isLocateAll) return noteAtPosition(string, fret)
    if (this.isLocation) return `${string}:${noteAtPosition(string, fret)}`
    return `${string}:${fret}`
  }

  private pickNextPosition(): void {
    this.solution.set([])
    this.wrongPick.set([])
    this.picks.set([])
    this.missed.set([])
    if (this.bag.length === 0) {
      this.bag = this.questions()
      this.shuffleArray(this.bag)
    }
    // Taken from the end; a new round must not start with the question just asked.
    const last = this.currentPosition()
    const end = this.bag.length - 1
    if (end > 0 && last && this.questionKey(this.bag[end]!) === this.questionKey(last)) {
      ;[this.bag[0], this.bag[end]] = [this.bag[end]!, this.bag[0]!]
    }
    const position = this.bag.pop()
    if (position) {
      this.currentPosition.set(position)
      this.open = { number: ++this.asked, shownAt: performance.now(), pausedMs: 0 }
    }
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
    const timer = this.typedPayload.timer
    if (timer.mode === 'countdown') {
      this.countdownTotal = timer.seconds
      this.countdownTimer.start(
        timer.seconds,
        (remaining) => this.countdownRemaining.set(remaining),
        () => {
          this.clearTimers()
          this.expireQuestion()
        },
      )
    } else if (timer.mode === 'beat_pulse') {
      const ms = Math.round(60000 / timer.bpm)
      this.beatPulseRef = setInterval(() => {
        this.expireQuestion()
        this.beatActive.set(true)
        this.beatFlashRef = setTimeout(() => this.beatActive.set(false), 100)
      }, ms)
    }
  }

  /** Time ran out: it counts as failed and towards the question limit (issue #642). */
  private expireQuestion(): void {
    this.settle('timeout', null)
    this.wrongCount.update((c) => c + 1)
    this.currentStreak.set(0)
    this.advance()
  }

  private clearBeatPulse(): void {
    if (this.beatPulseRef) {
      clearInterval(this.beatPulseRef)
      this.beatPulseRef = null
    }
    if (this.beatFlashRef) {
      clearTimeout(this.beatFlashRef)
      this.beatFlashRef = null
      this.beatActive.set(false)
    }
  }

  private clearTimers(): void {
    this.advanceHeld = false
    this.countdownTimer.stop()
    this.clearBeatPulse()
    if (this.advanceTimeoutRef) {
      clearTimeout(this.advanceTimeoutRef)
      this.advanceTimeoutRef = null
    }
  }
}
