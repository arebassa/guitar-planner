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
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { ProgressSpinner } from 'primeng/progressspinner'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { CriterionCounterComponent } from '../shared/criterion-counter.component'
import { CriterionConsecutiveComponent } from '../shared/criterion-consecutive.component'
import { CriterionFreeComponent } from '../shared/criterion-free.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { ExecutionKeybindings } from '../../domain/user-settings'

interface ChordRef {
  chordId: string
  fingeringId: string | null
}

interface ResolvedChord {
  chordId: string
  name: string
  fingeringData: ChordFingeringData | null
}

/**
 * Interactive execution for a `chord_changes` exercise. A tempo-locked cursor
 * advances through the chord sequence (4 beats per chord at the exercise BPM,
 * fallback 60), looping until the user finishes, then collects the
 * success-criterion result. Mirrors the `fretboard-sweep-execution` shell.
 * See specs/ui/chord-changes-execution.spec.md and ADR-0039.
 */
@Component({
  selector: 'app-chord-changes-execution',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Tag,
    Tooltip,
    ProgressSpinner,
    ChordDiagramComponent,
    CriterionCounterComponent,
    CriterionConsecutiveComponent,
    CriterionFreeComponent,
  ],
  styles: [
    `
      .cc-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .cc-loading,
      .cc-error {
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
      .pos-counter {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
      }
      .current-chord {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 16px;
      }
      .chord-name {
        font-size: 90px;
        font-weight: 700;
        line-height: 1;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
        user-select: none;
      }
      .chord-diagram {
        width: 120px;
      }
      .next-preview {
        font-size: 1.2rem;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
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
        .chord-name {
          font-size: 64px;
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
    <div class="cc-execution">
      @if (phase() === 'loading') {
        <div class="cc-loading"><p-progressspinner [strokeWidth]="'3'" /></div>
      } @else if (loadError()) {
        <div class="cc-error">
          <p style="color: var(--red-400)">
            {{ 'chord_changes.execution.load_error' | translate }}
          </p>
        </div>
      } @else if (phase() === 'preparation') {
        <div class="prep-screen">
          <div>
            <h2 class="prep-title">{{ 'chord_changes.execution.title' | translate }}</h2>
            <p class="prep-subtitle">
              {{ sequence().length }}
              {{ 'chord_changes.execution.chords_in_sequence' | translate }} ·
              {{ effectiveBpm }} bpm · {{ 'chord_changes.execution.beats_hint' | translate }}
            </p>
          </div>
          <div class="prep-strip">
            @for (id of sequence(); track $index) {
              <span class="chord-chip">{{ nameOf(id) }}</span>
            }
          </div>
          <p-button
            severity="primary"
            styleClass="prep-start-btn"
            icon="pi pi-play"
            [label]="'chord_changes.execution.start' | translate"
            (onClick)="startExecution()"
          />
        </div>
      } @else if (phase() === 'executing') {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="pos-counter">{{ cursorIndex() + 1 }} / {{ sequence().length }}</span>
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-stop-circle"
              [pTooltip]="'chord_changes.execution.finish_early' | translate"
              tooltipPosition="bottom"
              (onClick)="finishEarly()"
            />
          </div>

          <div class="current-chord">
            @if (current(); as c) {
              <span class="chord-name">{{ c.name }}</span>
              @if (c.fingeringData) {
                <div class="chord-diagram">
                  <app-chord-diagram [fingeringData]="c.fingeringData" />
                </div>
              }
            }
            @if (next(); as n) {
              <span class="next-preview">→ {{ n.name }}</span>
            }
          </div>

          <div class="beat-dots">
            @for (b of beatDots; track b) {
              <span class="beat-dot" [class.active]="b === beat()"></span>
            }
          </div>

          <div class="sequence-strip">
            @for (id of sequence(); track $index) {
              <span class="seq-chip" [class.seq-chip--current]="$index === cursorIndex()">{{
                nameOf(id)
              }}</span>
            }
          </div>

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
                <span>{{ 'chord_changes.execution.bpm_reference' | translate }}</span>
                <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
              </div>
            }
          </div>
        </div>
      } @else if (phase() === 'rating') {
        <div class="rating-screen">
          <div class="session-summary">
            <div class="summary-row">
              <span class="summary-label">{{
                'chord_changes.execution.summary.loops' | translate
              }}</span>
              <span class="summary-value">{{ loopsCompleted() }}</span>
            </div>
            @if (successCriterion.type === 'repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'chord_changes.execution.summary.correct' | translate
                }}</span>
                <span class="summary-value">{{ criterionCount() }}</span>
              </div>
            }
            @if (successCriterion.type === 'consecutive_repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'chord_changes.execution.summary.best_streak' | translate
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
                    ? 'chord_changes.execution.criterion_met'
                    : 'chord_changes.execution.criterion_not_met'
                  ) | translate
                "
              />
              <p-button
                severity="primary"
                styleClass="w-full mt-4"
                [label]="'chord_changes.execution.back_to_practice' | translate"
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
                  <span>{{ 'chord_changes.execution.bpm_reference' | translate }}</span>
                  <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
                </div>
              }
            </div>
            <div class="rating-actions">
              <p-button
                severity="danger"
                icon="pi pi-times"
                [label]="'chord_changes.execution.not_met' | translate"
                (onClick)="emitResult(false)"
              />
              <p-button
                severity="success"
                icon="pi pi-check"
                [label]="'chord_changes.execution.met' | translate"
                (onClick)="emitResult(true)"
              />
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ChordChangesExecutionComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input({ required: true }) successCriterion!: SuccessCriterionPayload
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() finishRequest = 0
  @Output() readonly criterionResult = new EventEmitter<{ met: boolean }>()

  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)

  readonly phase = signal<'loading' | 'preparation' | 'executing' | 'rating'>('loading')
  readonly loadError = signal(false)

  ngOnChanges(changes: SimpleChanges): void {
    const finishChange = changes['finishRequest']
    if (!finishChange || finishChange.firstChange || this.phase() !== 'executing') return
    this.finishEarly()
  }

  private readonly chordNames = signal<Map<string, string>>(new Map())
  private readonly fingeringData = signal<Map<string, ChordFingeringData>>(new Map())
  private poolFingeringByChord = new Map<string, string | null>()
  readonly sequence = signal<string[]>([])

  readonly cursorIndex = signal(0)
  readonly beat = signal(0)
  readonly criterionCount = signal(0)
  readonly criterionReached = signal(false)
  readonly loopsCompleted = signal(0)

  private timerRef: ReturnType<typeof setInterval> | null = null
  readonly beatsPerChord = 4
  readonly beatDots = [0, 1, 2, 3]

  get effectiveBpm(): number {
    return this.bpm ?? 60
  }

  private get pool(): ChordRef[] {
    return (this.payload['chords'] as ChordRef[]) ?? []
  }

  private get snapshotSequence(): string[] {
    return (this.payload['sequence'] as string[]) ?? []
  }

  private get sequenceType(): 'sequential' | 'random' {
    return (this.payload['sequenceType'] as 'sequential' | 'random') ?? 'sequential'
  }

  private get randomSequenceLength(): number {
    return (this.payload['randomConstraints'] as { sequenceLength?: number })?.sequenceLength ?? 8
  }

  private resolve(id: string | undefined): ResolvedChord | null {
    if (id === undefined) return null
    const fid = this.poolFingeringByChord.get(id) ?? null
    return {
      chordId: id,
      name: this.chordNames().get(id) ?? id,
      fingeringData: fid ? (this.fingeringData().get(fid) ?? null) : null,
    }
  }

  readonly current = computed(() => this.resolve(this.sequence()[this.cursorIndex()]))
  readonly next = computed(() => {
    const s = this.sequence()
    if (s.length === 0) return null
    return this.resolve(s[(this.cursorIndex() + 1) % s.length])
  })

  nameOf(id: string): string {
    return this.chordNames().get(id) ?? id
  }

  async ngOnInit(): Promise<void> {
    this.poolFingeringByChord = new Map(this.pool.map((r) => [r.chordId, r.fingeringId]))
    try {
      const all = await this.chordService.search('')
      this.chordNames.set(new Map(all.map((c) => [c.id, c.name])))

      const distinctWithFingering = [
        ...new Set(this.pool.filter((r) => r.fingeringId).map((r) => r.chordId)),
      ]
      const fmap = new Map<string, ChordFingeringData>()
      await Promise.all(
        distinctWithFingering.map(async (chordId) => {
          const fingerings = await this.fingeringService.getAll(chordId)
          for (const f of fingerings) fmap.set(f.id, f.fingeringData)
        }),
      )
      this.fingeringData.set(fmap)
    } catch {
      // Names/fingerings degrade to raw chordId / name-only — non-fatal.
    }

    this.sequence.set(this.buildSequence())
    if (this.sequence().length === 0) {
      this.loadError.set(true)
    } else {
      this.phase.set('preparation')
    }
  }

  private buildSequence(): string[] {
    if (this.snapshotSequence.length > 0) return this.snapshotSequence
    const poolIds = this.pool.map((r) => r.chordId)
    if (poolIds.length === 0) return []
    const len = this.randomSequenceLength
    const out: string[] = []
    if (this.sequenceType === 'random') {
      while (out.length < len) out.push(...this.shuffle(poolIds))
    } else {
      while (out.length < len) out.push(...poolIds)
    }
    return out.slice(0, len)
  }

  private shuffle(ids: string[]): string[] {
    const s = [...ids]
    for (let i = s.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[s[i], s[j]] = [s[j], s[i]]
    }
    return s
  }

  startExecution(): void {
    this.cursorIndex.set(0)
    this.beat.set(0)
    this.phase.set('executing')
    this.startTimer()
  }

  private startTimer(): void {
    this.stopTimer()
    this.timerRef = setInterval(() => this.tick(), 60000 / this.effectiveBpm)
  }

  private tick(): void {
    const nextBeat = this.beat() + 1
    if (nextBeat >= this.beatsPerChord) {
      this.beat.set(0)
      const len = this.sequence().length
      const nextIndex = (this.cursorIndex() + 1) % len
      this.cursorIndex.set(nextIndex)
      if (nextIndex === 0) this.loopsCompleted.update((n) => n + 1)
    } else {
      this.beat.set(nextBeat)
    }
  }

  private stopTimer(): void {
    if (this.timerRef) {
      clearInterval(this.timerRef)
      this.timerRef = null
    }
  }

  finishEarly(): void {
    this.stopTimer()
    this.criterionResult.emit({
      met: this.successCriterion.type === 'free' ? true : this.criterionReached(),
    })
  }

  emitResult(met: boolean): void {
    this.criterionResult.emit({ met })
  }

  ngOnDestroy(): void {
    this.stopTimer()
  }
}
