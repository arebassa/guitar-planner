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
import { ProgressSpinner } from 'primeng/progressspinner'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import { BeatCursorService } from '../shared/beat-cursor.service'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'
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
 * (BeatCursorService) advances through the chord sequence (4 beats per chord
 * at the exercise BPM, fallback 60), looping until the user finishes via the
 * shared execution shell's "Terminar"/pause controls (ADR-0044). See
 * specs/ui/chord-changes-execution.spec.md and ADR-0039.
 */
@Component({
  selector: 'app-chord-changes-execution',
  standalone: true,
  imports: [TranslatePipe, ProgressSpinner, ChordDiagramComponent],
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
      .exec-screen {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .exec-header {
        display: flex;
        align-items: center;
        justify-content: center;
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
          <p style="color: var(--danger-color)">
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
        </div>
      } @else {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="pos-counter">{{ cursorIndex() + 1 }} / {{ sequence().length }}</span>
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
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)
  private readonly beatCursor = inject(BeatCursorService)

  readonly phase = signal<'loading' | 'preparation' | 'executing'>('loading')
  readonly loadError = signal(false)

  private readonly chordNames = signal<Map<string, string>>(new Map())
  private readonly fingeringData = signal<Map<string, ChordFingeringData>>(new Map())
  readonly sequence = signal<ChordRef[]>([])

  readonly cursorIndex = signal(0)
  readonly beat = signal(0)

  /** Frozen in the Practice (ADR-0080); 4 for those generated earlier. */
  get beatsPerChord(): number {
    return (this.payload['config'] as { beatsPerChord?: number } | undefined)?.beatsPerChord ?? 4
  }

  get beatDots(): number[] {
    return Array.from({ length: this.beatsPerChord }, (_, i) => i)
  }

  // Quick Practice (ADR-0067) auto-starts the instant this component exists
  // — start() can fire synchronously before ngOnInit's own chord/fingering
  // fetch below has resolved. When that happens, defer the actual
  // 'executing' transition until the data arrives instead of letting
  // ngOnInit's tail stomp phase back to 'preparation' (issue #540).
  private startRequested = false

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
    const config = this.payload['config'] as { sequenceLength?: number } | undefined
    const random = this.payload['randomConstraints'] as { sequenceLength?: number } | undefined
    return config?.sequenceLength ?? random?.sequenceLength ?? 8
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
    } else if (this.startRequested) {
      this.startRequested = false
      this.beginExecuting()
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

  start(): void {
    if (this.phase() === 'loading') {
      this.startRequested = true
      return
    }
    this.beginExecuting()
  }

  private beginExecuting(): void {
    this.cursorIndex.set(0)
    this.beat.set(0)
    this.phase.set('executing')
    this.beatCursor.start({
      bpm: this.effectiveBpm,
      itemCount: this.sequence().length,
      beatsPerItem: this.beatsPerChord,
      loop: true,
      onBeat: (b) => this.beat.set(b),
      onAdvance: (i) => this.cursorIndex.set(i),
    })
  }

  finish(): void {
    this.beatCursor.stop()
    this.completed.emit(null)
  }

  pause(): void {
    this.beatCursor.pause()
  }

  resume(): void {
    this.beatCursor.resume()
  }

  isPaused(): boolean {
    return this.beatCursor.isPaused()
  }

  ngOnDestroy(): void {
    this.beatCursor.stop()
  }
}
