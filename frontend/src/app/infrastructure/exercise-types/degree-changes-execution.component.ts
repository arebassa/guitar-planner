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
import { BeatCursorService } from '../shared/beat-cursor.service'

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
        } @else {
          <div class="exec-screen">
            <div class="exec-header">
              <span class="exec-title">{{ drill.name }}</span>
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
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly scaleService = inject(ScaleService)
  private readonly drillService = inject(DegreesDrillService)
  private readonly el = inject(ElementRef)
  private readonly beatCursor = inject(BeatCursorService)

  readonly drill = signal<DegreesDrill | null>(null)
  readonly drillError = signal(false)
  readonly scale = signal<Scale | null>(null)
  readonly scaleLoading = signal(true)

  readonly sequence = signal<DegreeInfo[]>([])
  readonly cursorIndex = signal(0)
  readonly hintsVisible = signal(false)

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
    await this.loadScale()
  }

  ngOnDestroy(): void {
    this.beatCursor.stop()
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
    // itemCount: 1 makes the cursor "advance" (fire onAdvance) every
    // beatsPerChord beats forever — this component tracks its own
    // sequence/cursorIndex state in advanceChord(), so the service's own
    // index is unused, it's purely a metronome tick here. No beat dots in
    // this UI, so onBeat is a no-op.
    this.beatCursor.start({
      bpm: this.bpm || 60,
      itemCount: 1,
      beatsPerItem: this.drill()!.beatsPerChord,
      loop: true,
      onBeat: () => {},
      onAdvance: () => this.advanceChord(),
    })
  }

  advanceChord(): void {
    if (this.cursorIndex() >= this.drill()!.sequenceLength - 1) {
      this.generateSequence()
    } else {
      this.cursorIndex.update((n) => n + 1)
    }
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

  finish(): void {
    this.beatCursor.stop()
    this.completed.emit(null)
  }

  /** No-op when advanceMode is 'manual' (nothing is running to pause). */
  pause(): void {
    this.beatCursor.pause()
  }

  resume(): void {
    this.beatCursor.resume()
  }

  isPaused(): boolean {
    return this.beatCursor.isPaused()
  }

  private readonly onKeydown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (this.drillError() || this.scaleLoading() || !this.scale()) return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advanceChord()
    }
  }
}
