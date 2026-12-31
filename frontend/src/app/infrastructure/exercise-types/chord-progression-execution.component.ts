import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  inject,
  signal,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Select } from 'primeng/select'
import { ProgressSpinner } from 'primeng/progressspinner'
import {
  ProgressionBarsComponent,
  type ProgressionPattern,
} from '../shared/progression-bars.component'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import {
  chordAt,
  DEFAULT_PROGRESSION_BPM,
  pulsesPerBar,
  totalPulses,
  type TimelineChord,
} from '../../domain/chord-progression-exercise'
import { AVAILABLE_KEYS } from '../exercises/forms/degree-resolver.utils'
import { cellsPerBeat } from '../library/strumming-pattern-form.utils'
import { harmonyOf, timelineOf, type ViewChordEntry } from '../shared/chord-progression-view'
import { PulseClock } from './pulse-clock'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

/**
 * Interactive execution of a `chord_progression` exercise (ADR-0085). One clock
 * drives the chord, the bar and the strumming position; the progression and the
 * pattern loop by their own lengths until the student finishes. A Practice
 * carries everything it needs; only older ones still load the library pattern.
 * See specs/ui/chord-progression-execution.spec.md.
 */
@Component({
  selector: 'app-chord-progression-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Select,
    ProgressSpinner,
    ProgressionBarsComponent,
    ChordDiagramComponent,
  ],
  styles: [
    `
      .cp-execution {
        display: flex;
        flex-direction: column;
        min-height: 100%;
      }
      .cp-loading {
        display: flex;
        justify-content: center;
        padding: 48px 16px;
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
      .prep-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .key-selector {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-width: 200px;
      }
      .key-selector label {
        font-size: var(--text-xs);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-color-secondary);
      }
      .exec-screen {
        display: flex;
        flex-direction: column;
        min-height: 100%;
      }
      .exec-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .pos-counter {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
      }
      .header-key {
        width: 120px;
      }
      .current-chord {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px 24px;
        padding: 12px 16px;
        text-align: center;
      }
      .chord-names {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        min-width: 0;
        max-width: 100%;
      }
      .chord-main {
        font-size: clamp(2.5rem, 12vw, 4.5rem);
        font-weight: 700;
        line-height: 1.05;
        color: var(--primary-color);
        font-family: var(--font-mono, monospace);
        overflow-wrap: anywhere;
      }
      .chord-main--long {
        font-size: clamp(1.6rem, 7vw, 3.5rem);
      }
      .chord-roman {
        font-size: 1.4rem;
        font-weight: 700;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
      }
      .remaining {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .next-preview {
        font-size: 1.5rem;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
        overflow-wrap: anywhere;
      }
      .fingering {
        width: 110px;
        text-align: center;
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }
      .maximized .chord-main {
        font-size: clamp(3rem, 16vw, 9rem);
      }
      .maximized .fingering {
        width: 180px;
      }
      .bars-section {
        padding: 4px 16px 12px;
      }
      .beat-dots {
        display: flex;
        gap: 10px;
        justify-content: center;
        padding: 4px 0 8px;
        flex-shrink: 0;
      }
      .beat-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--surface-border);
        transition: background 0.08s;
      }
      .beat-dot.active {
        background: var(--primary-color);
      }
      .sequence-strip {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding: 8px 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .seq-chip,
      .chord-chip {
        padding: 2px 8px;
        border-radius: 4px;
        border: 1px solid var(--surface-border);
        background: var(--surface-card);
        font-family: var(--font-mono, monospace);
        font-size: 0.85rem;
        color: var(--text-color);
        white-space: nowrap;
      }
      .seq-chip--current {
        background: var(--primary-color);
        color: var(--primary-color-text, #06202a);
        border-color: var(--primary-color);
        font-weight: 700;
      }
      .strumming-label {
        display: block;
        margin-top: 6px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      @media (max-width: 479px) {
        .header-key {
          width: 90px;
        }
        .exec-header {
          padding: 8px 12px;
        }
        .bars-section {
          padding: 4px 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="cp-execution" [class.maximized]="maximized">
      @if (phase() === 'loading') {
        <div class="cp-loading"><p-progressspinner [strokeWidth]="'3'" /></div>
      } @else if (phase() === 'preparation') {
        <div class="prep-screen">
          <div>
            <h2 class="prep-title">{{ 'chord_progression.execution.title' | translate }}</h2>
            <p class="prep-subtitle">
              {{
                'chord_progression.execution.overview'
                  | translate: { chords: chords().length, pulses: total(), bpm: effectiveBpm }
              }}
            </p>
          </div>
          @if (harmony === 'degrees') {
            <div class="key-selector">
              <label>{{ 'chord_progression.execution.key' | translate }}</label>
              <p-select
                [options]="keyOptions"
                [ngModel]="selectedKey()"
                (onChange)="onKeyChange($event.value)"
              />
            </div>
          }
          <div class="prep-strip">
            @for (c of chords(); track $index) {
              <span class="chord-chip">{{ c.label }} · {{ c.beats }}</span>
            }
          </div>
          <app-progression-bars
            [chords]="chords()"
            [pattern]="pattern()"
            [barCount]="2"
            [stacked]="true"
          />
        </div>
      } @else {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="pos-counter">{{ cursorIndex() + 1 }} / {{ chords().length }}</span>
            @if (harmony === 'degrees') {
              <p-select
                styleClass="header-key"
                [options]="keyOptions"
                [ngModel]="selectedKey()"
                (onChange)="onKeyChange($event.value)"
              />
            }
          </div>

          @if (current(); as c) {
            <div class="current-chord">
              <div class="chord-names">
                <span class="chord-main" [class.chord-main--long]="c.label.length > 8">{{
                  c.label
                }}</span>
                @if (c.detail) {
                  <span class="chord-roman">{{ c.detail }}</span>
                }
                <span class="remaining">{{
                  'chord_progression.execution.remaining' | translate: { count: remaining() }
                }}</span>
              </div>
              @if (fingering(); as f) {
                <div class="fingering">
                  @for (key of [cursorIndex()]; track key) {
                    <app-chord-diagram [fingeringData]="f.fingeringData" />
                  }
                  {{ f.label }}
                </div>
              }
              @if (next(); as n) {
                <span class="next-preview">→ {{ n.label }}</span>
              }
            </div>
          }

          <div class="beat-dots">
            @for (b of beatDots(); track b) {
              <span class="beat-dot" [class.active]="b === beat()"></span>
            }
          </div>

          <div class="bars-section">
            <app-progression-bars
              [chords]="chords()"
              [pattern]="pattern()"
              [fromBar]="bar()"
              [barCount]="2"
              [activeCell]="cell()"
              [stacked]="true"
              [large]="maximized"
            />
            @if (pattern(); as p) {
              <span class="strumming-label"
                >{{ 'exercise.chord_progression.strumming_pattern' | translate }}:
                {{ p.name }}</span
              >
            }
          </div>

          <div class="sequence-strip">
            @for (c of chords(); track $index) {
              <span class="seq-chip" [class.seq-chip--current]="$index === cursorIndex()">{{
                c.label
              }}</span>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ChordProgressionExecutionComponent
  implements ExerciseExecutionComponent, OnInit, OnDestroy
{
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly strummingSvc = inject(StrummingPatternService)
  private readonly clock = new PulseClock()

  readonly phase = signal<'loading' | 'preparation' | 'executing'>('loading')
  readonly pattern = signal<ProgressionPattern | null>(null)
  readonly selectedKey = signal<string>('C')
  readonly chords = signal<TimelineChord[]>([])

  /** Grid cell sounding now, counted from the start. */
  readonly cell = signal(0)
  readonly cursorIndex = signal(0)
  readonly beat = signal(0)
  readonly remaining = signal(0)
  readonly bar = signal(0)

  readonly keyOptions = AVAILABLE_KEYS

  get harmony() {
    return harmonyOf(this.payload)
  }

  get effectiveBpm(): number {
    return this.bpm ?? DEFAULT_PROGRESSION_BPM
  }

  total(): number {
    return totalPulses(this.chords())
  }

  current(): TimelineChord | null {
    return this.chords()[this.cursorIndex()] ?? null
  }

  next(): TimelineChord | null {
    const chords = this.chords()
    return chords.length ? chords[(this.cursorIndex() + 1) % chords.length] : null
  }

  fingering() {
    const entries = (this.payload['chords'] ?? []) as ViewChordEntry[]
    return entries[this.cursorIndex()]?.fingering ?? null
  }

  /** One dot per pulse of the current chord, while they can still be read. */
  beatDots(): number[] {
    const beats = this.current()?.beats ?? 0
    return beats <= 16 ? Array.from({ length: beats }, (_, i) => i) : []
  }

  async ngOnInit(): Promise<void> {
    const mode = this.payload['mode'] as string | undefined
    this.selectedKey.set((this.payload['key'] as string) ?? (mode === 'minor' ? 'A' : 'C'))
    this.buildTimeline()
    this.pattern.set(await this.loadPattern())
    this.phase.set('preparation')
    if (this.startRequested) this.start()
  }

  private async loadPattern(): Promise<ProgressionPattern | null> {
    const frozen = this.payload['strummingPattern'] as ProgressionPattern | null | undefined
    if (frozen) return frozen
    const ref = this.payload['strummingPatternRef'] as string | null
    if (!ref) return null
    try {
      return await this.strummingSvc.getById(ref)
    } catch {
      return null
    }
  }

  private buildTimeline(): void {
    this.chords.set(timelineOf(this.payload, this.selectedKey()))
  }

  onKeyChange(key: string): void {
    this.selectedKey.set(key)
    this.buildTimeline()
  }

  /** "Empezar" can arrive before the data does, when there is no Pre-Start
   *  Countdown (issues #645-#647, like #540). */
  private startRequested = false

  start(): void {
    if (this.phase() === 'loading') {
      this.startRequested = true
      return
    }
    this.phase.set('executing')
    const pattern = this.pattern()
    const perPulse = cellsPerBeat(pattern?.subdivision ?? 'eighth')
    const perBar = pulsesPerBar(pattern?.timeSignature ?? '4/4')
    this.clock.start(60000 / this.effectiveBpm / perPulse, (cell) => {
      const pulse = Math.floor(cell / perPulse)
      const at = chordAt(this.chords(), pulse)
      this.cell.set(cell)
      this.cursorIndex.set(at.index)
      this.beat.set(at.into)
      this.remaining.set(at.remaining)
      this.bar.set(Math.floor(pulse / perBar))
    })
  }

  finish(): void {
    this.clock.stop()
    this.completed.emit(null)
  }

  pause(): void {
    this.clock.pause()
  }

  resume(): void {
    this.clock.resume()
  }

  isPaused(): boolean {
    return this.clock.isPaused()
  }

  ngOnDestroy(): void {
    this.clock.stop()
  }
}
