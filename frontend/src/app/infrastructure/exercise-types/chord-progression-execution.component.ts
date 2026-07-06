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
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { Select } from 'primeng/select'
import { ProgressSpinner } from 'primeng/progressspinner'
import { StrummingPatternDiagramComponent } from '../shared/strumming-pattern-diagram.component'
import { CriterionCounterComponent } from '../shared/criterion-counter.component'
import { CriterionConsecutiveComponent } from '../shared/criterion-consecutive.component'
import { CriterionFreeComponent } from '../shared/criterion-free.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import {
  toRoman,
  qualitySuffix,
  resolveDegree,
  AVAILABLE_KEYS,
} from '../exercises/forms/degree-resolver.utils'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { ExecutionKeybindings } from '../../domain/user-settings'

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
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Tag,
    Tooltip,
    Select,
    ProgressSpinner,
    StrummingPatternDiagramComponent,
    CriterionCounterComponent,
    CriterionConsecutiveComponent,
    CriterionFreeComponent,
  ],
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
      .prep-start-btn {
        width: 100%;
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
        .chord-roman {
          font-size: 64px;
        }
        .chord-concrete {
          font-size: 1.6rem;
        }
        .header-key {
          width: 90px;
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
          <p-button
            severity="primary"
            styleClass="prep-start-btn"
            icon="pi pi-play"
            [label]="'chord_progression.execution.start' | translate"
            (onClick)="startExecution()"
          />
        </div>
      } @else if (phase() === 'executing') {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="pos-counter">{{ cursorIndex() + 1 }} / {{ degrees.length }}</span>
            <p-select
              styleClass="header-key"
              [options]="keyOptions"
              [ngModel]="selectedKey()"
              (onChange)="onKeyChange($event.value)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-stop-circle"
              [pTooltip]="'chord_progression.execution.finish_early' | translate"
              tooltipPosition="bottom"
              (onClick)="finishEarly()"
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
              <app-strumming-pattern-diagram [pattern]="sp" />
            </div>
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
                <span>{{ 'chord_progression.execution.bpm_reference' | translate }}</span>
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
                'chord_progression.execution.summary.loops' | translate
              }}</span>
              <span class="summary-value">{{ loopsCompleted() }}</span>
            </div>
            @if (successCriterion.type === 'repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'chord_progression.execution.summary.correct' | translate
                }}</span>
                <span class="summary-value">{{ criterionCount() }}</span>
              </div>
            }
            @if (successCriterion.type === 'consecutive_repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'chord_progression.execution.summary.best_streak' | translate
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
                    ? 'chord_progression.execution.criterion_met'
                    : 'chord_progression.execution.criterion_not_met'
                  ) | translate
                "
              />
              <p-button
                severity="primary"
                styleClass="w-full mt-4"
                [label]="'chord_progression.execution.back_to_practice' | translate"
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
                  <span>{{ 'chord_progression.execution.bpm_reference' | translate }}</span>
                  <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
                </div>
              }
            </div>
            <div class="rating-actions">
              <p-button
                severity="danger"
                icon="pi pi-times"
                [label]="'chord_progression.execution.not_met' | translate"
                (onClick)="emitResult(false)"
              />
              <p-button
                severity="success"
                icon="pi pi-check"
                [label]="'chord_progression.execution.met' | translate"
                (onClick)="emitResult(true)"
              />
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ChordProgressionExecutionComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input({ required: true }) successCriterion!: SuccessCriterionPayload
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() finishRequest = 0
  @Output() readonly criterionResult = new EventEmitter<{ met: boolean }>()

  private readonly strummingSvc = inject(StrummingPatternService)

  readonly phase = signal<'loading' | 'preparation' | 'executing' | 'rating'>('loading')
  readonly strummingPattern = signal<StrummingPattern | null>(null)
  readonly selectedKey = signal<string>('C')

  ngOnChanges(changes: SimpleChanges): void {
    const finishChange = changes['finishRequest']
    if (!finishChange || finishChange.firstChange || this.phase() !== 'executing') return
    this.finishEarly()
  }

  readonly cursorIndex = signal(0)
  readonly beat = signal(0)
  readonly criterionCount = signal(0)
  readonly criterionReached = signal(false)
  readonly loopsCompleted = signal(0)

  private timerRef: ReturnType<typeof setInterval> | null = null
  readonly beatsPerChord = 4
  readonly beatDots = [0, 1, 2, 3]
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
  }

  onKeyChange(key: string): void {
    this.selectedKey.set(key)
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
      const len = this.degrees.length
      if (len === 0) return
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
