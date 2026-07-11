import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { ProgressSpinner } from 'primeng/progressspinner'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import type { ExecutionKeybindings } from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'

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
  imports: [TranslatePipe, Button, Tooltip, ProgressSpinner, ChordDiagramComponent],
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
            @for (ref of sequence(); track $index) {
              <span class="chord-chip">{{ nameOf(ref.chordId) }}</span>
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
            @for (ref of sequence(); track $index) {
              <span class="seq-chip" [class.seq-chip--current]="$index === cursorIndex()">{{
                nameOf(ref.chordId)
              }}</span>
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
          </div>
          <p-button
            severity="primary"
            styleClass="w-full mt-4"
            [label]="'chord_changes.execution.back_to_practice' | translate"
            (onClick)="emitCompleted()"
          />
        </div>
      }
    </div>
  `,
})
export class ChordChangesExecutionComponent
  implements ExerciseExecutionComponent, OnInit, OnDestroy
{
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)

  readonly phase = signal<'loading' | 'preparation' | 'executing' | 'rating'>('loading')
  readonly loadError = signal(false)

  private readonly chordNames = signal<Map<string, string>>(new Map())
  private readonly fingeringData = signal<Map<string, ChordFingeringData>>(new Map())
  readonly sequence = signal<ChordRef[]>([])

  readonly cursorIndex = signal(0)
  readonly beat = signal(0)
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

  private get snapshotSequence(): ChordRef[] {
    return (this.payload['sequence'] as ChordRef[]) ?? []
  }

  private get generationMode(): 'fixed' | 'random' {
    return (this.payload['generationMode'] as 'fixed' | 'random') ?? 'random'
  }

  private get sequenceType(): 'sequential' | 'random' {
    return (this.payload['sequenceType'] as 'sequential' | 'random') ?? 'sequential'
  }

  private get randomSequenceLength(): number {
    return (this.payload['randomConstraints'] as { sequenceLength?: number })?.sequenceLength ?? 8
  }

  private resolve(ref: ChordRef | undefined): ResolvedChord | null {
    if (ref === undefined) return null
    return {
      chordId: ref.chordId,
      name: this.chordNames().get(ref.chordId) ?? ref.chordId,
      fingeringData: ref.fingeringId ? (this.fingeringData().get(ref.fingeringId) ?? null) : null,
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
    const seq = this.buildSequence()
    this.sequence.set(seq)

    try {
      const all = await this.chordService.search('')
      this.chordNames.set(new Map(all.map((c) => [c.id, c.name])))

      // Distinct chords (either mode) that need their fingering diagrams fetched —
      // in fixed mode each position carries its own fingeringId, so a chord's
      // fingering list only needs to be fetched once regardless of how many
      // positions/fingering variants reference it.
      const distinctWithFingering = [
        ...new Set(seq.filter((r) => r.fingeringId).map((r) => r.chordId)),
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

    if (this.sequence().length === 0) {
      this.loadError.set(true)
    } else {
      this.phase.set('preparation')
    }
  }

  private buildSequence(): ChordRef[] {
    if (this.generationMode === 'fixed') {
      return this.snapshotSequence
    }
    const poolIds = this.pool.map((r) => r.chordId)
    if (poolIds.length === 0) return []
    const poolFingeringByChord = new Map(this.pool.map((r) => [r.chordId, r.fingeringId]))
    const len = this.randomSequenceLength
    const ids: string[] = []
    if (this.sequenceType === 'random') {
      while (ids.length < len) ids.push(...this.shuffle(poolIds))
    } else {
      while (ids.length < len) ids.push(...poolIds)
    }
    return ids
      .slice(0, len)
      .map((chordId) => ({ chordId, fingeringId: poolFingeringByChord.get(chordId) ?? null }))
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
    this.completed.emit(null)
  }

  emitCompleted(): void {
    this.completed.emit(null)
  }

  ngOnDestroy(): void {
    this.stopTimer()
  }
}
