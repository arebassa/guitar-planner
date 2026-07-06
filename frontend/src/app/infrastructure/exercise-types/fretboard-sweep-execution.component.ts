import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  OnInit,
  OnDestroy,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ProgressBar } from 'primeng/progressbar'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardPosition } from '../shared/fretboard-svg.component'
import { CriterionCounterComponent } from '../shared/criterion-counter.component'
import { CriterionConsecutiveComponent } from '../shared/criterion-consecutive.component'
import { CriterionFreeComponent } from '../shared/criterion-free.component'
import { CountdownTimerService } from '../shared/countdown-timer.service'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { SweepDrill } from '../../domain/sweep-drill'
import type { ChromaticNote } from '../../domain/fretboard-drill'

export interface FretboardSweepPayloadV1 {
  version: 1
  sweepDrillId: string
}

// Standard EADGBE tuning: open chromatic index per string (1=E4 … 6=E2).
const OPEN_NOTE_INDEX: Record<number, number> = { 1: 4, 2: 11, 3: 7, 4: 2, 5: 9, 6: 4 }
const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

function noteAtPosition(stringNum: number, fret: number): string {
  const open = OPEN_NOTE_INDEX[stringNum] ?? 4
  return CHROMATIC[(open + fret) % 12]
}

function findNotePositions(
  note: string,
  strings: number[],
  fretFrom: number,
  fretTo: number,
): FretboardPosition[] {
  const result: FretboardPosition[] = []
  for (const s of strings) {
    for (let f = fretFrom; f <= fretTo; f++) {
      if (noteAtPosition(s, f) === note) result.push({ string: s, fret: f })
    }
  }
  return result
}

function keyLabel(key: string): string {
  if (key === 'Space') return '␣'
  if (key === 'Enter') return '↵'
  return key.toUpperCase()
}

function matchesKey(e: KeyboardEvent, key: string): boolean {
  if (key === 'Space') return e.key === ' '
  return e.key.toLowerCase() === key.toLowerCase()
}

@Component({
  selector: 'app-fretboard-sweep-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    ProgressBar,
    ToggleSwitch,
    Tag,
    Tooltip,
    FretboardSvgComponent,
    CriterionCounterComponent,
    CriterionConsecutiveComponent,
    CriterionFreeComponent,
  ],
  providers: [CountdownTimerService],
  styles: [
    `
      .sweep-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .prep-screen {
        display: flex;
        flex-direction: column;
        gap: 24px;
        max-width: 480px;
        margin: 0 auto;
        padding: 24px 16px;
        width: 100%;
      }
      .prep-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
        margin: 0 0 4px;
      }
      .prep-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
      }
      .prep-config {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .prep-config__row {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        flex-wrap: wrap;
      }
      .prep-config__label {
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        min-width: 80px;
        padding-top: 3px;
      }
      .prep-config__chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .note-chip {
        display: inline-flex;
        align-items: center;
        padding: 2px 8px;
        border-radius: 4px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
      }
      .prep-fretboard-toggle {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .prep-fretboard-toggle label {
        font-size: var(--text-base);
        font-weight: 500;
        color: var(--text-color);
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .prep-toggle-hint {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
      }
      .prep-start-btn {
        width: 100%;
      }
      .exec-screen {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .exec-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .note-counter {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
      }
      .current-note-display {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .note-name {
        font-size: 120px;
        font-weight: 700;
        color: var(--text-color);
        line-height: 1;
        font-family: var(--font-mono, monospace);
        user-select: none;
      }
      .timer-section {
        padding: 0 16px 8px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex-shrink: 0;
      }
      .timer-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-align: right;
      }
      .timer-bar {
        height: 4px !important;
      }
      .progress-bar {
        height: 2px !important;
        margin: 0 16px;
      }
      .criterion-section {
        padding: 12px 16px;
        flex-shrink: 0;
      }
      .criterion-text-only {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .bpm-value {
        font-weight: 700;
        color: var(--primary-color);
        font-family: var(--font-mono, monospace);
      }
      .siguiente-section {
        padding: 12px 16px;
        display: flex;
        justify-content: center;
        flex-shrink: 0;
      }
      .fretboard-section {
        border-top: 1px solid var(--surface-border);
        padding: 16px;
        flex-shrink: 0;
        display: flex;
        justify-content: center;
        overflow-x: auto;
      }
      .rating-screen {
        display: flex;
        flex-direction: column;
        gap: 20px;
        max-width: 480px;
        margin: 0 auto;
        padding: 24px 16px;
        width: 100%;
      }
      .session-summary {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .summary-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: var(--text-sm);
      }
      .summary-label {
        color: var(--text-color-secondary);
      }
      .summary-value {
        font-weight: 600;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
      }
      .auto-result {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
      }
      .criterion-panel {
        padding: 12px 16px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
      }
      .rating-actions {
        display: flex;
        gap: 12px;
        justify-content: center;
      }
      .mt-4 {
        margin-top: 16px;
      }
      .w-full {
        width: 100%;
      }
      @media (max-width: 479px) {
        .note-name {
          font-size: 80px;
        }
        .rating-actions {
          flex-direction: column;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="sweep-execution">
      @if (phase() === 'preparation') {
        <div class="prep-screen">
          <div class="prep-header">
            <h2 class="prep-title">{{ drill.name }}</h2>
            <p class="prep-subtitle">
              {{ drill.strings.length }} {{ 'fretboard_sweep.execution.strings' | translate }} ·
              {{ drill.fretFrom }}–{{ drill.fretTo }} · {{ drill.allowedNotes.length }}
              {{ 'fretboard_sweep.execution.notes' | translate }} · {{ timerDescription() }} ·
              {{ noteCountDescription() }}
            </p>
          </div>

          <div class="prep-config">
            <div class="prep-config__row">
              <span class="prep-config__label">{{
                'fretboard_sweep.execution.allowed_notes' | translate
              }}</span>
              <div class="prep-config__chips">
                @for (note of drill.allowedNotes; track note) {
                  <span class="note-chip">{{ note }}</span>
                }
              </div>
            </div>
          </div>

          <div class="prep-fretboard-toggle">
            <label for="prep-fretboard-toggle">
              <p-toggleswitch
                [ngModel]="showFretboard()"
                (onChange)="showFretboard.set($event.checked)"
                inputId="prep-fretboard-toggle"
              />
              {{ 'fretboard_sweep.execution.show_fretboard_toggle' | translate }}
            </label>
            <p class="prep-toggle-hint">
              {{ 'fretboard_sweep.execution.fretboard_toggle_hint' | translate }}
            </p>
          </div>

          <p-button
            severity="primary"
            styleClass="prep-start-btn"
            [label]="'fretboard_sweep.execution.start' | translate"
            icon="pi pi-play"
            (onClick)="startExecution()"
          />
        </div>
      }

      @if (phase() === 'executing') {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="note-counter">
              @if (drill.noteCount !== null) {
                {{
                  'fretboard_sweep.execution.note_counter'
                    | translate: { current: noteIndex() + 1, total: drill.noteCount }
                }}
              } @else {
                {{
                  'fretboard_sweep.execution.note_counter_open'
                    | translate: { current: noteIndex() + 1 }
                }}
              }
            </span>
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-stop-circle"
              [pTooltip]="'fretboard_sweep.execution.finish_early' | translate"
              tooltipPosition="bottom"
              (onClick)="finishEarly()"
            />
          </div>

          <div class="current-note-display">
            <span class="note-name">{{ currentNote() }}</span>
          </div>

          @if (drill.timer.mode === 'countdown') {
            <div class="timer-section">
              <p-progressbar [value]="countdownPct()" [showValue]="false" styleClass="timer-bar" />
              <span class="timer-label"
                >{{ countdownRemaining() }}
                {{ 'fretboard_sweep.execution.seconds_label' | translate }}</span
              >
            </div>
          }

          @if (drill.noteCount !== null) {
            <p-progressbar [value]="progressPct()" [showValue]="false" styleClass="progress-bar" />
          }

          <div class="criterion-section">
            @if (successCriterion.type === 'repetitions') {
              <app-criterion-counter
                [criterion]="successCriterion"
                [keybindings]="keybindings"
                (countChange)="criterionCount.set($event)"
                (reachedChange)="criterionReached.set($event)"
              />
            } @else if (successCriterion.type === 'consecutive_repetitions') {
              <app-criterion-consecutive
                [criterion]="successCriterion"
                [keybindings]="keybindings"
                (countChange)="criterionCount.set($event)"
                (reachedChange)="criterionReached.set($event)"
              />
            } @else if (successCriterion.type === 'free') {
              <app-criterion-free [criterion]="successCriterion" />
            } @else if (successCriterion.type === 'bpm_target') {
              <div class="criterion-text-only">
                <span>{{ 'fretboard_sweep.execution.bpm_reference' | translate }}</span>
                <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
              </div>
            }
          </div>

          <div class="siguiente-section">
            <p-button
              severity="secondary"
              [label]="'fretboard_sweep.execution.next' | translate"
              icon="pi pi-forward"
              (onClick)="advanceNote()"
              [pTooltip]="nextKeyHint()"
              tooltipPosition="top"
            />
          </div>

          @if (showFretboard()) {
            <div class="fretboard-section">
              <app-fretboard-svg
                [fretFrom]="drill.fretFrom"
                [fretTo]="drill.fretTo"
                [strings]="drill.strings"
                [highlightedPositions]="currentNotePositions()"
              />
            </div>
          }
        </div>
      }

      @if (phase() === 'rating') {
        <div class="rating-screen">
          <div class="session-summary">
            <div class="summary-row">
              <span class="summary-label">{{
                'fretboard_sweep.execution.summary.notes_shown' | translate
              }}</span>
              <span class="summary-value">{{ notesShown() }}</span>
            </div>
            @if (successCriterion.type === 'repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'fretboard_sweep.execution.summary.correct' | translate
                }}</span>
                <span class="summary-value">{{ criterionCount() }}</span>
              </div>
            }
            @if (successCriterion.type === 'consecutive_repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'fretboard_sweep.execution.summary.best_streak' | translate
                }}</span>
                <span class="summary-value">{{ criterionCount() }}</span>
              </div>
            }
          </div>

          @if (
            successCriterion.type === 'repetitions' ||
            successCriterion.type === 'consecutive_repetitions'
          ) {
            <div class="auto-result">
              <p-tag
                [severity]="criterionReached() ? 'success' : 'danger'"
                [value]="
                  (criterionReached()
                    ? 'fretboard_sweep.execution.criterion_met'
                    : 'fretboard_sweep.execution.criterion_not_met'
                  ) | translate
                "
              />
              <p-button
                severity="primary"
                styleClass="w-full mt-4"
                [label]="'fretboard_sweep.execution.back_to_practice' | translate"
                (onClick)="emitResult(criterionReached())"
              />
            </div>
          }

          @if (successCriterion.type === 'free' || successCriterion.type === 'bpm_target') {
            <div class="criterion-panel">
              @if (successCriterion.type === 'free') {
                <app-criterion-free [criterion]="successCriterion" />
              } @else {
                <div class="criterion-text-only">
                  <span>{{ 'fretboard_sweep.execution.bpm_reference' | translate }}</span>
                  <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
                </div>
              }
            </div>
            <div class="rating-actions">
              <p-button
                severity="danger"
                icon="pi pi-times"
                [label]="'fretboard_sweep.execution.not_met' | translate"
                (onClick)="emitResult(false)"
              />
              <p-button
                severity="success"
                icon="pi pi-check"
                [label]="'fretboard_sweep.execution.met' | translate"
                (onClick)="emitResult(true)"
              />
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class FretboardSweepExecutionComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) payload!: FretboardSweepPayloadV1
  @Input({ required: true }) drill!: SweepDrill
  @Input({ required: true }) successCriterion!: SuccessCriterionPayload
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() finishRequest = 0
  @Output() readonly criterionResult = new EventEmitter<{ met: boolean }>()

  private readonly countdownTimerService = inject(CountdownTimerService)
  private readonly t = inject(TranslateService)

  readonly phase = signal<'preparation' | 'executing' | 'rating'>('preparation')
  readonly showFretboard = signal(false)

  ngOnChanges(changes: SimpleChanges): void {
    const finishChange = changes['finishRequest']
    if (!finishChange || finishChange.firstChange || this.phase() !== 'executing') return
    this.finishEarly()
  }

  readonly noteQueue = signal<ChromaticNote[]>([])
  readonly noteIndex = signal(0)
  readonly notesShown = signal(0)
  readonly currentNote = computed<ChromaticNote | null>(
    () => this.noteQueue()[this.noteIndex()] ?? null,
  )

  readonly countdownRemaining = signal(0)

  readonly criterionCount = signal(0)
  readonly criterionReached = signal(false)

  readonly progressPct = computed(() => {
    const total = this.drill.noteCount
    if (!total) return 0
    return Math.round((this.noteIndex() / total) * 100)
  })

  readonly isFinished = computed(
    () => this.drill.noteCount !== null && this.noteIndex() + 1 >= this.drill.noteCount,
  )

  readonly countdownPct = computed(() => {
    const timer = this.drill.timer
    if (timer.mode !== 'countdown') return 100
    return Math.round((this.countdownRemaining() / timer.seconds) * 100)
  })

  readonly currentNotePositions = computed<FretboardPosition[]>(() => {
    const note = this.currentNote()
    if (!note) return []
    return findNotePositions(note, this.drill.strings, this.drill.fretFrom, this.drill.fretTo)
  })

  readonly nextKeyHint = computed(
    () => `[ ${keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)} ]`,
  )

  ngOnInit(): void {
    document.addEventListener('keydown', this.onKeydown)
  }

  ngOnDestroy(): void {
    this.countdownTimerService.stop()
    document.removeEventListener('keydown', this.onKeydown)
  }

  startExecution(): void {
    const count =
      this.drill.noteCount !== null ? this.drill.noteCount : this.drill.allowedNotes.length * 3
    this.noteQueue.set(this.randomNotes(count))
    this.noteIndex.set(0)
    this.notesShown.set(0)
    this.phase.set('executing')
    if (this.drill.timer.mode === 'countdown') this.startCountdown()
  }

  advanceNote(): void {
    this.countdownTimerService.stop()
    this.notesShown.update((n) => n + 1)
    if (this.isFinished()) {
      this.criterionResult.emit({
        met: this.successCriterion.type === 'free' ? true : this.criterionReached(),
      })
      return
    }
    this.noteIndex.update((n) => n + 1)
    if (this.drill.noteCount === null && this.noteIndex() >= this.noteQueue().length - 3) {
      this.noteQueue.update((q) => [...q, ...this.randomNotes(this.drill.allowedNotes.length * 3)])
    }
    if (this.drill.timer.mode === 'countdown') this.startCountdown()
  }

  finishEarly(): void {
    this.countdownTimerService.stop()
    this.notesShown.update((n) => n + 1)
    this.criterionResult.emit({
      met: this.successCriterion.type === 'free' ? true : this.criterionReached(),
    })
  }

  emitResult(met: boolean): void {
    this.criterionResult.emit({ met })
  }

  timerDescription(): string {
    const timer = this.drill.timer
    return timer.mode === 'countdown'
      ? `${timer.seconds} s`
      : this.t.instant('fretboard_sweep.execution.timer_free')
  }

  noteCountDescription(): string {
    return this.drill.noteCount !== null
      ? `${this.drill.noteCount} ${this.t.instant('fretboard_sweep.execution.notes')}`
      : this.t.instant('fretboard_sweep.execution.open_session')
  }

  private startCountdown(): void {
    const timer = this.drill.timer
    if (timer.mode !== 'countdown') return
    this.countdownTimerService.start(
      timer.seconds,
      (remaining) => this.countdownRemaining.set(remaining),
      () => this.advanceNote(),
    )
  }

  private randomNotes(n: number): ChromaticNote[] {
    const pool = this.drill.allowedNotes
    const out: ChromaticNote[] = []
    while (out.length < n) {
      const shuffled = [...pool]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      out.push(...shuffled)
    }
    return out.slice(0, n)
  }

  private readonly onKeydown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (this.phase() !== 'executing') return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advanceNote()
    }
  }
}
