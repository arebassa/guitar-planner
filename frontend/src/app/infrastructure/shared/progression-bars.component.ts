import { Component, computed, input } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import {
  barSegments,
  pulsesPerBar,
  type TimelineChord,
} from '../../domain/chord-progression-exercise'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import { cellsPerBeat, computeGridCells, strokeIcon } from '../library/strumming-pattern-form.utils'

export type ProgressionPattern = Pick<
  StrummingPattern,
  'name' | 'timeSignature' | 'subdivision' | 'bars' | 'pattern'
>

/**
 * Bars of a chord progression: over each one, the chord in force at its start and
 * the interior changes on their pulse; under them, the strumming pattern, which
 * repeats by its own length. Used by the form preview, the static view and the
 * execution. See specs/ui/chord-progression-bars.spec.md.
 */
@Component({
  selector: 'app-progression-bars',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .bars {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
        gap: 10px;
      }
      .bars--stacked {
        grid-template-columns: 1fr;
      }
      .bar {
        display: grid;
        row-gap: 3px;
        border-left: 3px solid var(--text-color-secondary);
        border-right: 3px solid var(--text-color-secondary);
        padding: 2px 3px;
        min-width: 0;
      }
      .bar-number {
        grid-column: 1 / -1;
        font-size: 0.7rem;
        color: var(--text-color-secondary);
      }
      .segment {
        grid-row: 2;
        min-width: 0;
        border-left: 2px solid var(--primary-color);
        padding: 0 3px;
        line-height: 1.15;
      }
      .segment--held {
        border-left-style: dashed;
        opacity: 0.6;
      }
      .segment-label,
      .segment-detail {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .segment-label {
        font-weight: 700;
        font-family: var(--font-mono, monospace);
        color: var(--text-color);
      }
      .segment-detail {
        font-size: 0.72rem;
        color: var(--text-color-secondary);
      }
      .cell {
        grid-row: 3;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: 44px;
        background: var(--surface-ground);
        border: 1px solid transparent;
        overflow: hidden;
      }
      .cell--pulse {
        border-left: 1px solid var(--text-color-secondary);
      }
      .cell--active {
        background: var(--primary-color);
        color: var(--primary-color-text, #06202a);
      }
      .cell-label {
        font-size: 0.6rem;
        opacity: 0.75;
      }
      .cell-stroke {
        font-weight: 700;
        font-size: 1rem;
        min-height: 1.3em;
      }
      .next-cycle {
        opacity: 0.35;
      }
      .bars--large .cell {
        min-height: 80px;
      }
      .bars--large .cell-stroke {
        font-size: 1.8rem;
      }
      .bars--large .segment-label {
        font-size: 1.6rem;
      }
    `,
  ],
  template: `
    <div class="bars" [class.bars--stacked]="stacked()" [class.bars--large]="large()">
      @for (bar of bars(); track bar.number) {
        <div
          class="bar"
          [attr.data-bar]="bar.number + 1"
          [style.grid-template-columns]="'repeat(' + cellsPerBar() + ', minmax(0, 1fr))'"
        >
          <span class="bar-number">{{
            'chord_progression.bar' | translate: { number: bar.number + 1 }
          }}</span>
          @for (segment of bar.segments; track segment.from) {
            <span
              class="segment"
              [class.segment--held]="!segment.starts"
              [class.next-cycle]="segment.nextCycle && dimNextCycle()"
              [attr.data-pulse]="segment.from + 1"
              [style.grid-column]="segment.column"
              [title]="segment.chord.label"
            >
              <span class="segment-label">{{ segment.chord.label }}</span>
              @if (segment.chord.detail) {
                <span class="segment-detail">{{ segment.chord.detail }}</span>
              }
            </span>
          }
          @for (cell of bar.cells; track $index) {
            <span
              class="cell"
              [class.cell--pulse]="cell.isBeatStart"
              [class.cell--active]="cell.active"
              [attr.data-stroke]="cell.stroke"
              [style.grid-column]="$index + 1"
            >
              <span class="cell-label">{{ cell.beatLabel }}</span>
              <span class="cell-stroke">{{ strokeIcon(cell.stroke) }}</span>
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class ProgressionBarsComponent {
  readonly chords = input.required<TimelineChord[]>()
  readonly pattern = input<ProgressionPattern | null>(null)
  readonly fromBar = input(0)
  readonly barCount = input(1)
  /** Grid cell sounding now, counted from the start and never wrapped. */
  readonly activeCell = input<number | null>(null)
  readonly stacked = input(false)
  readonly large = input(false)
  readonly dimNextCycle = input(false)

  readonly strokeIcon = strokeIcon

  private readonly timeSignature = computed(() => this.pattern()?.timeSignature ?? '4/4')
  private readonly perPulse = computed(() => cellsPerBeat(this.pattern()?.subdivision ?? 'eighth'))
  readonly cellsPerBar = computed(() => pulsesPerBar(this.timeSignature()) * this.perPulse())

  private readonly patternCells = computed(() => {
    const p = this.pattern()
    return computeGridCells(
      this.timeSignature(),
      p?.subdivision ?? 'eighth',
      p?.bars ?? 1,
      p?.pattern ?? [],
    )
  })

  readonly bars = computed(() => {
    const chords = this.chords()
    const cells = this.patternCells()
    const perBar = this.cellsPerBar()
    const perPulse = this.perPulse()
    const active = this.activeCell()
    return Array.from({ length: this.barCount() }, (_, i) => {
      const number = this.fromBar() + i
      const first = number * perBar
      return {
        number,
        segments: barSegments(chords, pulsesPerBar(this.timeSignature()), number).map((s) => ({
          ...s,
          chord: chords[s.chordIndex],
          column: `${s.from * perPulse + 1} / span ${s.length * perPulse}`,
        })),
        cells: Array.from({ length: perBar }, (_, j) => ({
          ...cells[(first + j) % cells.length],
          active: active === first + j,
        })),
      }
    })
  })
}
