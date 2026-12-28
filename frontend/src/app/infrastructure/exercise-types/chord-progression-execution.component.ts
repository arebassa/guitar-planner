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
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Select } from 'primeng/select'
import { ProgressSpinner } from 'primeng/progressspinner'
import { StrummingPatternDiagramComponent } from '../shared/strumming-pattern-diagram.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import { BeatCursorService } from '../shared/beat-cursor.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import {
  toRoman,
  qualitySuffix,
  resolveDegree,
  AVAILABLE_KEYS,
} from '../exercises/forms/degree-resolver.utils'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

interface DegreeEntry {
  degree: number
  quality: string
}

/**
 * Interactive execution for a `chord_progression` exercise. A tempo-locked cursor
 * advances through the degree progression (4 beats per degree at the exercise
 * BPM, fallback 60), showing each degree as Roman numeral + the concrete chord
 * for a user-chosen key, beside the strumming pattern; loops until the user
 * finishes, then collects the success-criterion result. Sibling of
 * `chord-changes-execution`. See specs/ui/chord-progression-execution.spec.md
 * and ADR-0039.
 */
@Component({
  selector: 'app-chord-progression-execution',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Select, ProgressSpinner, StrummingPatternDiagramComponent],
  styles: [
    `
      .cp-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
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
        height: 100%;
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
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 16px;
      }
      .chord-roman {
        font-size: 90px;
        font-weight: 700;
        line-height: 1;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
        user-select: none;
      }
      .chord-concrete {
        font-size: 2.2rem;
        font-weight: 700;
        color: var(--primary-color);
        font-family: var(--font-mono, monospace);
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
      .strumming-section {
        border-top: 1px solid var(--surface-border);
        padding: 12px 16px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex-shrink: 0;
      }
      .strumming-label {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      @media (max-width: 479px) {
        .chord-roman {
          font-size: 64px;
        }
        .chord-concrete {
          font-size: 1.6rem;
        }
        .header-key {
          width: 90px;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="cp-execution">
      @if (phase() === 'loading') {
        <div class="cp-loading"><p-progressspinner [strokeWidth]="'3'" /></div>
      } @else if (phase() === 'preparation') {
        <div class="prep-screen">
          <div>
            <h2 class="prep-title">{{ 'chord_progression.execution.title' | translate }}</h2>
            <p class="prep-subtitle">
              {{ degrees.length }}
              {{ 'chord_progression.execution.degrees_in_progression' | translate }} ·
              {{ effectiveBpm }} bpm · {{ 'chord_progression.execution.beats_hint' | translate }}
            </p>
          </div>
          <div class="key-selector">
            <label>{{ 'chord_progression.execution.key' | translate }}</label>
            <p-select
              [options]="keyOptions"
              [ngModel]="selectedKey()"
              (onChange)="onKeyChange($event.value)"
            />
          </div>
          <div class="prep-strip">
            @for (d of degrees; track $index) {
              <span class="chord-chip">{{ roman(d) }}</span>
            }
          </div>
        </div>
      } @else {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="pos-counter">{{ cursorIndex() + 1 }} / {{ degrees.length }}</span>
            <p-select
              styleClass="header-key"
              [options]="keyOptions"
              [ngModel]="selectedKey()"
              (onChange)="onKeyChange($event.value)"
            />
          </div>

          <div class="current-chord">
            @if (current(); as c) {
              <span class="chord-roman">{{ roman(c) }}</span>
              <span class="chord-concrete">{{ concrete(c) }}</span>
            }
            @if (next(); as n) {
              <span class="next-preview">→ {{ roman(n) }} ({{ concrete(n) }})</span>
            }
          </div>

          <div class="beat-dots">
            @for (b of beatDots; track b) {
              <span class="beat-dot" [class.active]="b === beat()"></span>
            }
          </div>

          <div class="sequence-strip">
            @for (d of degrees; track $index) {
              <span class="seq-chip" [class.seq-chip--current]="$index === cursorIndex()">{{
                roman(d)
              }}</span>
            }
          </div>

          @if (strummingPattern(); as sp) {
            <div class="strumming-section">
              <span class="strumming-label"
                >{{ 'exercise.chord_progression.strumming_pattern' | translate }}:
                {{ sp.name }}</span
              >
              <app-strumming-pattern-diagram [pattern]="sp" [maximized]="maximized" />
            </div>
          }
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
  private readonly beatCursor = inject(BeatCursorService)

  readonly phase = signal<'loading' | 'preparation' | 'executing'>('loading')
  readonly strummingPattern = signal<StrummingPattern | null>(null)
  readonly selectedKey = signal<string>('C')

  readonly cursorIndex = signal(0)
  readonly beat = signal(0)

  /** Frozen in the Practice (ADR-0080); 4 for those generated earlier. */
  get beatsPerChord(): number {
    return (this.payload['config'] as { beatsPerChord?: number } | undefined)?.beatsPerChord ?? 4
  }

  get beatDots(): number[] {
    return Array.from({ length: this.beatsPerChord }, (_, i) => i)
  }
  readonly keyOptions = AVAILABLE_KEYS

  get mode(): string {
    return (this.payload['mode'] as string) ?? 'major'
  }

  get degrees(): DegreeEntry[] {
    return (this.payload['degrees'] as DegreeEntry[]) ?? []
  }

  get strummingRef(): string | null {
    return (this.payload['strummingPatternRef'] as string) ?? null
  }

  get effectiveBpm(): number {
    return this.bpm ?? 60
  }

  roman(d: DegreeEntry): string {
    return toRoman(d.degree) + qualitySuffix(d.quality)
  }

  concrete(d: DegreeEntry): string {
    return resolveDegree(this.selectedKey(), this.mode, d.degree, d.quality)
  }

  readonly current = computed<DegreeEntry | null>(() => this.degrees[this.cursorIndex()] ?? null)
  readonly next = computed<DegreeEntry | null>(() => {
    const g = this.degrees
    return g.length ? g[(this.cursorIndex() + 1) % g.length] : null
  })

  async ngOnInit(): Promise<void> {
    this.selectedKey.set(this.mode === 'minor' ? 'A' : 'C')
    const ref = this.strummingRef
    if (ref) {
      try {
        this.strummingPattern.set(await this.strummingSvc.getById(ref))
      } catch {
        this.strummingPattern.set(null)
      }
    }
    this.phase.set('preparation')
    if (this.startRequested) this.start()
  }

  onKeyChange(key: string): void {
    this.selectedKey.set(key)
  }

  /** "Empezar" can arrive before the data does, when there is no Pre-Start
   *  Countdown (issues #645-#647, like #540). */
  private startRequested = false

  start(): void {
    if (this.phase() === 'loading') {
      this.startRequested = true
      return
    }
    this.cursorIndex.set(0)
    this.beat.set(0)
    this.phase.set('executing')
    this.beatCursor.start({
      bpm: this.effectiveBpm,
      itemCount: this.degrees.length,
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
