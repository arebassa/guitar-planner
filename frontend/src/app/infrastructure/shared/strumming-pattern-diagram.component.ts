import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core'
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

// Maximized Execution Mode (issue #377): unlike a fretboard SVG, this grid
// already occupies 100% of its container's width in both normal and
// maximized states — there's no natural "unscaled" reference width to derive
// a scale factor from. Instead we scale against the exercise shell's own
// known normal (non-maximized) width, so the size bump is proportional to the
// real space gained on each screen. Same 4x cap as Maximized Fretboard Sizing
// (issue #375), for consistency.
const NORMAL_SHELL_WIDTH = 960
const MAX_SCALE = 4
const BASE_GRID_CELL_MIN_HEIGHT = 56
const BASE_GRID_GAP = 4
const BASE_BEAT_LABEL_FONT_SIZE = 10
const BASE_STROKE_ICON_FONT_SIZE = 18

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
      }
      .grid-cell {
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
        color: var(--text-color-secondary);
      }
      .stroke-icon {
        font-weight: bold;
      }
      .stroke-down,
      .stroke-accent_down {
        color: var(--primary-color);
      }
      .stroke-up,
      .stroke-accent_up {
        color: var(--success-color);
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
        [style.gap.px]="gridGap()"
      >
        @for (cell of cells(); track cell.index) {
          <div
            class="grid-cell"
            [class.grid-cell--beat-start]="cell.isBeatStart"
            [class.grid-cell--active]="cell.stroke !== null"
            [ngClass]="'stroke-' + (cell.stroke ?? 'rest')"
            [style.min-height.px]="gridCellMinHeight()"
          >
            <span class="beat-label" [style.font-size.px]="beatLabelFontSize()">{{
              cell.beatLabel
            }}</span>
            <span class="stroke-icon" [style.font-size.px]="strokeIconFontSize()">{{
              strokeIcon(cell.stroke)
            }}</span>
          </div>
        }
      </div>

      @if (showLegend()) {
        <div class="pattern-legend">
          @for (item of legend; track item.stroke) {
            <span class="legend-item">
              <span
                class="stroke-icon"
                [ngClass]="'stroke-' + item.stroke"
                [style.font-size.px]="baseStrokeIconFontSize"
                >{{ item.icon }}</span
              >
              <span>{{ item.labelKey | translate }}</span>
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class StrummingPatternDiagramComponent implements OnInit, OnDestroy {
  readonly pattern = input.required<StrummingPattern>()
  readonly showLegend = input<boolean>(false)
  /** Maximized Execution Mode (issue #377) — grows cell size and text past
   *  their normal fixed values instead of just leaving extra whitespace as
   *  the (already width-fluid) grid stretches wider. */
  readonly maximized = input<boolean>(false)

  readonly baseStrokeIconFontSize = BASE_STROKE_ICON_FONT_SIZE

  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private resizeObserver: ResizeObserver | null = null
  private readonly containerWidth = signal(0)

  ngOnInit(): void {
    const parent = this.elementRef.nativeElement.parentElement
    if (!parent) return
    this.resizeObserver = new ResizeObserver((entries) => {
      this.containerWidth.set(entries[0]?.contentRect.width ?? 0)
    })
    this.resizeObserver.observe(parent)
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect()
  }

  readonly scale = computed(() => {
    if (!this.maximized()) return 1
    const available = this.containerWidth()
    if (!available) return 1
    return Math.min(MAX_SCALE, Math.max(1, available / NORMAL_SHELL_WIDTH))
  })

  readonly gridCellMinHeight = computed(() => BASE_GRID_CELL_MIN_HEIGHT * this.scale())
  readonly gridGap = computed(() => BASE_GRID_GAP * this.scale())
  readonly beatLabelFontSize = computed(() => BASE_BEAT_LABEL_FONT_SIZE * this.scale())
  readonly strokeIconFontSize = computed(() => BASE_STROKE_ICON_FONT_SIZE * this.scale())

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
