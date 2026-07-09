import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { ScaleService } from '../../application/scale.service'
import { deriveScaleDegrees, type Scale, type DegreeInfo } from '../../domain/scale'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import type { DegreesDrill } from '../../domain/degrees-drill'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'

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
  imports: [TranslatePipe, Button, Tooltip, Skeleton, Message],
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
        .chord-slot {
          min-width: 48px;
          padding: 6px 8px;
        }
        .chord-slot__roman {
          font-size: 1.2rem;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="degree-changes-execution">
      @if (drillError()) {
        <div class="loading-screen">
          <p-message
            severity="error"
            [text]="'degree_changes.execution.drill_load_error' | translate"
          />
        </div>
      } @else if (drill(); as drill) {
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
                  <div
                    class="chord-slot"
                    [class.active]="cursorIndex() === i"
                    [attr.data-index]="i"
                  >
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
            </div>
            <p-button
              severity="primary"
              styleClass="w-full mt-4"
              [label]="'degree_changes.execution.back_to_practice' | translate"
              (onClick)="emitCompleted()"
            />
          </div>
        }
      }
    </div>
  `,
})
export class DegreeChangesExecutionComponent
  implements ExerciseExecutionComponent, OnInit, OnDestroy
{
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() finishRequest = 0
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly scaleService = inject(ScaleService)
  private readonly drillService = inject(DegreesDrillService)
  private readonly el = inject(ElementRef)

  readonly drill = signal<DegreesDrill | null>(null)
  readonly drillError = signal(false)
  readonly scale = signal<Scale | null>(null)
  readonly scaleLoading = signal(true)

  readonly phase = signal<'executing' | 'rating'>('executing')

  readonly sequence = signal<DegreeInfo[]>([])
  readonly cursorIndex = signal(0)
  readonly hintsVisible = signal(false)

  readonly chordsShown = signal(0)
  readonly sequencesShown = signal(0)

  readonly availableDegreeInfos = computed<DegreeInfo[]>(() => {
    const s = this.scale()
    if (!s) return []
    return deriveScaleDegrees(s).filter((d) => this.drill()!.selectedDegrees.includes(d.index))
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

  async ngOnInit(): Promise<void> {
    document.addEventListener('keydown', this.onKeydown)
    const id = this.payload['degreesDrillId'] as string | undefined
    if (!id) {
      this.drillError.set(true)
      return
    }
    try {
      this.drill.set(await this.drillService.getById(id))
    } catch {
      this.drillError.set(true)
      return
    }
    void this.loadScale()
  }

  ngOnDestroy(): void {
    this.stopBpmTimer()
    document.removeEventListener('keydown', this.onKeydown)
  }

  private async loadScale(): Promise<void> {
    this.scaleLoading.set(true)
    try {
      this.scale.set(await this.scaleService.getById(this.drill()!.scaleId))
      this.generateSequence()
      if (this.drill()!.advanceMode === 'bpm') this.startBpmTimer()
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
        { length: this.drill()!.sequenceLength },
        () => pool[Math.floor(Math.random() * pool.length)],
      ),
    )
    this.cursorIndex.set(0)
    this.hintsVisible.set(false)
  }

  private startBpmTimer(): void {
    this.stopBpmTimer()
    const intervalMs = (60 / (this.bpm || 60)) * this.drill()!.beatsPerChord * 1000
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
    if (this.cursorIndex() >= this.drill()!.sequenceLength - 1) {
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
    this.completed.emit(null)
  }

  emitCompleted(): void {
    this.completed.emit(null)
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
