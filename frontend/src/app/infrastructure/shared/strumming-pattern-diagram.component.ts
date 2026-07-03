import { Component, computed, input } from '@angular/core'
import { NgClass } from '@angular/common'
import { TranslatePipe } from '@ngx-translate/core'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import {
  computeGridCells,
  strokeIcon,
  cellsPerBar,
  STROKE_LEGEND,
  type GridCell,
} from '../library/strumming-pattern-form.utils'

/**
 * Read-only render of a StrummingPattern as a rhythmic grid (beat labels +
 * stroke glyphs). Reuses the exact visual grammar of the editable
 * `strumming-pattern-form` grid via the shared utils. Purely presentational —
 * no interaction, no outputs. See specs/ui/strumming-pattern-diagram.spec.md.
 */
@Component({
  selector: 'app-strumming-pattern-diagram',
  standalone: true,
  imports: [NgClass, TranslatePipe],
  styles: [
    `
      .diagram-wrap {
        overflow-x: auto;
        width: 100%;
      }
      .pattern-grid {
        display: grid;
        gap: 4px;
      }
      .grid-cell {
        min-height: 56px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background: var(--surface-ground);
        gap: 2px;
        padding: 2px;
      }
      .grid-cell--beat-start {
        border-left: 2px solid var(--primary-color);
      }
      .grid-cell--active {
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
      }
      .beat-label {
        font-size: 10px;
        color: var(--text-color-secondary);
      }
      .stroke-icon {
        font-size: 18px;
        font-weight: bold;
      }
      .stroke-down,
      .stroke-accent_down {
        color: var(--primary-color);
      }
      .stroke-up,
      .stroke-accent_up {
        color: var(--green-500);
      }
      .stroke-muted {
        color: var(--text-color-secondary);
      }
      .pattern-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 8px;
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
    `,
  ],
  template: `
    <div class="diagram-wrap">
      <div
        class="pattern-grid"
        [style.grid-template-columns]="'repeat(' + columnCount() + ', minmax(0, 1fr))'"
      >
        @for (cell of cells(); track cell.index) {
          <div
            class="grid-cell"
            [class.grid-cell--beat-start]="cell.isBeatStart"
            [class.grid-cell--active]="cell.stroke !== null"
            [ngClass]="'stroke-' + (cell.stroke ?? 'rest')"
          >
            <span class="beat-label">{{ cell.beatLabel }}</span>
            <span class="stroke-icon">{{ strokeIcon(cell.stroke) }}</span>
          </div>
        }
      </div>

      @if (showLegend()) {
        <div class="pattern-legend">
          @for (item of legend; track item.stroke) {
            <span class="legend-item">
              <span class="stroke-icon" [ngClass]="'stroke-' + item.stroke">{{ item.icon }}</span>
              <span>{{ item.labelKey | translate }}</span>
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class StrummingPatternDiagramComponent {
  readonly pattern = input.required<StrummingPattern>()
  readonly showLegend = input<boolean>(false)

  readonly cells = computed<GridCell[]>(() => {
    const p = this.pattern()
    return computeGridCells(p.timeSignature, p.subdivision, p.bars, p.pattern)
  })
  readonly columnCount = computed(
    () =>
      cellsPerBar(this.pattern().timeSignature, this.pattern().subdivision) * this.pattern().bars,
  )
  readonly legend = STROKE_LEGEND
  readonly strokeIcon = strokeIcon
}
