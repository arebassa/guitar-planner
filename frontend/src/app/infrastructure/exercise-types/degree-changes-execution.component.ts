import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { CriterionCounterComponent } from '../shared/criterion-counter.component'
import { CriterionConsecutiveComponent } from '../shared/criterion-consecutive.component'
import { CriterionFreeComponent } from '../shared/criterion-free.component'
import { ScaleService } from '../../application/scale.service'
import { deriveScaleDegrees, type Scale, type DegreeInfo } from '../../domain/scale'
import type { DegreesDrill, DegreeChangesPayloadV1 } from '../../domain/degrees-drill'
import type { SuccessCriterionPayload } from '../../domain/practice'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'

const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function keyLabel(key: string): string {
  if (key === 'Space') return '␣'
  if (key === 'Enter') return '↵'
  return key.toUpperCase()
}

function matchesKey(e: KeyboardEvent, key: string): boolean {
  if (key === 'Space') return e.key === ' '
  return e.key.toLowerCase() === key.toLowerCase()
}

/**
 * Interactive execution for a `degree_changes` exercise. Generates random
 * sequences of diatonic degrees from the drill's scale and shows a two-row
 * chart (Roman numeral + chord name, hidden by default). The cursor advances
 * automatically (BPM) or manually ("Siguiente"), looping until the parent ends
 * the session. See specs/ui/degree-changes-execution.spec.md and ADR-0038.
 */
@Component({
  selector: 'app-degree-changes-execution',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Tag,
    Tooltip,
    Skeleton,
    Message,
    CriterionCounterComponent,
    CriterionConsecutiveComponent,
    CriterionFreeComponent,
  ],
  styles: [
    `
      .degree-changes-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .loading-screen {
        padding: 24px 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 480px;
        margin: 0 auto;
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
      .exec-title {
        font-size: var(--text-base);
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .chord-chart-wrapper {
        overflow-x: auto;
        padding: 20px 16px;
        flex: 1;
        display: flex;
        align-items: center;
      }
      .chord-chart {
        display: flex;
        flex-direction: row;
        gap: 8px;
        min-width: fit-content;
      }
      .chord-slot {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        min-width: 56px;
        padding: 8px 12px;
        border-radius: 6px;
        border: 2px solid var(--surface-border);
        background: var(--surface-card);
        transition:
          border-color 0.15s,
          background 0.15s;
        user-select: none;
      }
      .chord-slot.active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
      }
      .chord-slot__roman {
        font-size: 1.4rem;
        font-weight: 700;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
        line-height: 1;
      }
      .chord-slot.active .chord-slot__roman {
        color: var(--primary-color);
      }
      .chord-slot__name {
        font-size: var(--text-sm);
        font-weight: 500;
        color: var(--text-color-secondary);
        opacity: 1;
        transition: opacity 0.2s;
        white-space: nowrap;
      }
      .chord-slot__name.hidden {
        opacity: 0;
        pointer-events: none;
      }
      .exec-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 12px 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
        flex-wrap: wrap;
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
        .chord-slot {
          min-width: 48px;
          padding: 6px 8px;
        }
        .chord-slot__roman {
          font-size: 1.2rem;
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
    <div class="degree-changes-execution">
      @if (scaleLoading()) {
        <div class="loading-screen">
          <p-skeleton height="48px" styleClass="w-full mb-3" />
          <p-skeleton height="120px" styleClass="w-full" />
        </div>
      } @else if (!scale()) {
        <div class="loading-screen">
          <p-message
            severity="error"
            [text]="'degree_changes.execution.scale_load_error' | translate"
          />
        </div>
      } @else if (phase() === 'executing') {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="exec-title">{{ drill.name }}</span>
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-stop-circle"
              [pTooltip]="'degree_changes.execution.finish' | translate"
              tooltipPosition="bottom"
              (onClick)="finishEarly()"
            />
          </div>

          <div class="chord-chart-wrapper">
            <div class="chord-chart">
              @for (item of sequence(); track $index; let i = $index) {
                <div class="chord-slot" [class.active]="cursorIndex() === i" [attr.data-index]="i">
                  <span class="chord-slot__roman">{{ item.roman }}</span>
                  <span class="chord-slot__name" [class.hidden]="!hintsVisible()">{{
                    deriveChordName(item.index)
                  }}</span>
                </div>
              }
            </div>
          </div>

          <div class="exec-controls">
            <p-button
              severity="secondary"
              [label]="
                (hintsVisible()
                  ? 'degree_changes.execution.hide_hints'
                  : 'degree_changes.execution.show_hints'
                ) | translate
              "
              [icon]="hintsVisible() ? 'pi pi-eye-slash' : 'pi pi-eye'"
              (onClick)="toggleHints()"
            />
            @if (drill.advanceMode === 'manual') {
              <p-button
                severity="primary"
                [label]="'degree_changes.execution.next' | translate"
                icon="pi pi-forward"
                [pTooltip]="nextKeyLabel()"
                tooltipPosition="top"
                (onClick)="advanceChord()"
              />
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
                <span>{{ 'degree_changes.execution.bpm_reference' | translate }}</span>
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
                'degree_changes.execution.summary.chords_shown' | translate
              }}</span>
              <span class="summary-value">{{ chordsShown() }}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">{{
                'degree_changes.execution.summary.sequences_shown' | translate
              }}</span>
              <span class="summary-value">{{ sequencesShown() }}</span>
            </div>
            @if (successCriterion.type === 'repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'degree_changes.execution.summary.correct' | translate
                }}</span>
                <span class="summary-value">{{ criterionCount() }}</span>
              </div>
            }
            @if (successCriterion.type === 'consecutive_repetitions') {
              <div class="summary-row">
                <span class="summary-label">{{
                  'degree_changes.execution.summary.best_streak' | translate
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
                    ? 'degree_changes.execution.criterion_met'
                    : 'degree_changes.execution.criterion_not_met'
                  ) | translate
                "
              />
              <p-button
                severity="primary"
                styleClass="w-full mt-4"
                [label]="'degree_changes.execution.back_to_practice' | translate"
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
                  <span>{{ 'degree_changes.execution.bpm_reference' | translate }}</span>
                  <span class="bpm-value">{{ successCriterion.bpm }} bpm</span>
                </div>
              }
            </div>
            <div class="rating-actions">
              <p-button
                severity="danger"
                icon="pi pi-times"
                [label]="'degree_changes.execution.not_met' | translate"
                (onClick)="emitResult(false)"
              />
              <p-button
                severity="success"
                icon="pi pi-check"
                [label]="'degree_changes.execution.met' | translate"
                (onClick)="emitResult(true)"
              />
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class DegreeChangesExecutionComponent implements OnInit, OnDestroy, OnChanges {
  @Input({ required: true }) payload!: DegreeChangesPayloadV1
  @Input({ required: true }) drill!: DegreesDrill
  @Input() bpm: number | null = null
  @Input({ required: true }) successCriterion!: SuccessCriterionPayload
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() finishRequest = 0
  @Output() readonly criterionResult = new EventEmitter<{ met: boolean }>()

  private readonly scaleService = inject(ScaleService)
  private readonly el = inject(ElementRef)

  readonly scale = signal<Scale | null>(null)
  readonly scaleLoading = signal(true)

  ngOnChanges(changes: SimpleChanges): void {
    const finishChange = changes['finishRequest']
    if (!finishChange || finishChange.firstChange || this.phase() !== 'executing') return
    this.finishEarly()
  }

  readonly phase = signal<'executing' | 'rating'>('executing')

  readonly sequence = signal<DegreeInfo[]>([])
  readonly cursorIndex = signal(0)
  readonly hintsVisible = signal(false)

  readonly chordsShown = signal(0)
  readonly sequencesShown = signal(0)

  readonly criterionCount = signal(0)
  readonly criterionReached = signal(false)

  readonly availableDegreeInfos = computed<DegreeInfo[]>(() => {
    const s = this.scale()
    if (!s) return []
    return deriveScaleDegrees(s).filter((d) => this.drill.selectedDegrees.includes(d.index))
  })

  readonly nextKeyLabel = computed(() =>
    keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote),
  )

  private bpmIntervalId: ReturnType<typeof setInterval> | null = null

  deriveChordName(degreeIndex: number): string {
    const s = this.scale()
    if (!s) return ''
    const rootIdx = CHROMATIC.indexOf(s.root)
    const offset = s.scaleType.intervals[degreeIndex]
    const chordRoot = CHROMATIC[(rootIdx + offset) % 12]
    const info = deriveScaleDegrees(s).find((d) => d.index === degreeIndex)
    const suffix =
      info?.quality === 'minor'
        ? 'm'
        : info?.quality === 'diminished'
          ? 'dim'
          : info?.quality === 'augmented'
            ? 'aug'
            : ''
    return chordRoot + suffix
  }

  ngOnInit(): void {
    void this.loadScale()
    document.addEventListener('keydown', this.onKeydown)
  }

  ngOnDestroy(): void {
    this.stopBpmTimer()
    document.removeEventListener('keydown', this.onKeydown)
  }

  private async loadScale(): Promise<void> {
    this.scaleLoading.set(true)
    try {
      this.scale.set(await this.scaleService.getById(this.drill.scaleId))
      this.generateSequence()
      if (this.drill.advanceMode === 'bpm') this.startBpmTimer()
    } catch {
      this.scale.set(null)
    } finally {
      this.scaleLoading.set(false)
    }
  }

  private generateSequence(): void {
    const pool = this.availableDegreeInfos()
    this.sequence.set(
      Array.from(
        { length: this.drill.sequenceLength },
        () => pool[Math.floor(Math.random() * pool.length)],
      ),
    )
    this.cursorIndex.set(0)
    this.hintsVisible.set(false)
  }

  private startBpmTimer(): void {
    this.stopBpmTimer()
    const intervalMs = (60 / (this.bpm || 60)) * this.drill.beatsPerChord * 1000
    this.bpmIntervalId = setInterval(() => this.advanceChord(), intervalMs)
  }

  private stopBpmTimer(): void {
    if (this.bpmIntervalId !== null) {
      clearInterval(this.bpmIntervalId)
      this.bpmIntervalId = null
    }
  }

  advanceChord(): void {
    this.chordsShown.update((n) => n + 1)
    if (this.cursorIndex() >= this.drill.sequenceLength - 1) {
      this.sequencesShown.update((n) => n + 1)
      this.generateSequence()
      this.scrollActiveToCenter()
      return
    }
    this.cursorIndex.update((n) => n + 1)
    this.scrollActiveToCenter()
  }

  private scrollActiveToCenter(): void {
    setTimeout(() => {
      this.el.nativeElement
        .querySelector('.chord-slot.active')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }, 0)
  }

  toggleHints(): void {
    this.hintsVisible.update((v) => !v)
  }

  finishEarly(): void {
    this.stopBpmTimer()
    this.chordsShown.update((n) => n + 1)
    this.criterionResult.emit({
      met: this.successCriterion.type === 'free' ? true : this.criterionReached(),
    })
  }

  emitResult(met: boolean): void {
    this.criterionResult.emit({ met })
  }

  private readonly onKeydown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (this.phase() !== 'executing') return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advanceChord()
    }
  }
}
