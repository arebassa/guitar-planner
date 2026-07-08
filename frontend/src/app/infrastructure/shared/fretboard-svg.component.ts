import { Component, computed, input } from '@angular/core'

export interface FretboardPosition {
  string: number
  fret: number
}

const STRING_NAMES: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
const FRET_MARKERS = new Set([3, 5, 7, 9, 15, 17, 19, 21])
const DOUBLE_DOT_FRETS = new Set([12, 24])

/**
 * Presentational fretboard diagram. Renders string lines, fret lines,
 * position markers, fret numbers, string names, and highlighted note
 * positions (filled dot for a fretted note, empty circle for an open string).
 *
 * Shared component intended for reuse across `fretboard_*` exercise types.
 */
@Component({
  selector: 'app-fretboard-svg',
  standalone: true,
  imports: [],
  template: `
    <svg
      [attr.width]="svgWidth()"
      [attr.height]="svgHeight()"
      [attr.viewBox]="'0 0 ' + svgWidth() + ' ' + svgHeight()"
      style="display: block; max-width: 100%"
    >
      <!-- String names -->
      @if (showStringNames()) {
        @for (s of sortedStrings(); track s) {
          <text
            [attr.x]="12"
            [attr.y]="stringY(s) + 4"
            text-anchor="middle"
            font-size="11"
            fill="var(--text-color-secondary)"
            font-family="var(--font-mono, monospace)"
          >
            {{ stringName(s) }}
          </text>
        }
      }

      <!-- String lines -->
      @for (s of sortedStrings(); track s) {
        <line
          [attr.x1]="fretX(0)"
          [attr.y1]="stringY(s)"
          [attr.x2]="fretX(spaceSpan() + 1)"
          [attr.y2]="stringY(s)"
          stroke="var(--text-color-secondary)"
          stroke-width="1.5"
        />
      }

      <!-- Fret lines -->
      @for (fi of fretLineIndices(); track fi) {
        @if (isNutLine(fi)) {
          <line
            [attr.x1]="fretX(fi)"
            [attr.y1]="padV + 4"
            [attr.x2]="fretX(fi)"
            [attr.y2]="svgHeight() - padV - 24"
            stroke="var(--surface-border)"
            stroke-linecap="square"
            [attr.stroke-width]="11"
          />
        } @else {
          <line
            [attr.x1]="fretX(fi)"
            [attr.y1]="padV"
            [attr.x2]="fretX(fi)"
            [attr.y2]="svgHeight() - padV"
            stroke="var(--surface-border)"
            [attr.stroke-width]="1"
          />
        }
      }

      <!-- Fret markers -->
      @for (fi of fretIndices(); track fi) {
        @if (isMarkerFret(fretFrom() + fi) && !isDoubleDotFret(fretFrom() + fi)) {
          <circle
            [attr.cx]="fretMidX(fi)"
            [attr.cy]="svgHeight() / 2"
            r="4"
            fill="var(--surface-border)"
          />
        }
        @if (isDoubleDotFret(fretFrom() + fi)) {
          <circle
            [attr.cx]="fretMidX(fi)"
            [attr.cy]="svgHeight() / 2 - 10"
            r="4"
            fill="var(--surface-border)"
          />
          <circle
            [attr.cx]="fretMidX(fi)"
            [attr.cy]="svgHeight() / 2 + 10"
            r="4"
            fill="var(--surface-border)"
          />
        }
      }

      <!-- Fret numbers -->
      @for (fi of fretIndices(); track fi) {
        <text
          [attr.x]="fretMidX(fi)"
          [attr.y]="svgHeight() - 4"
          text-anchor="middle"
          font-size="10"
          fill="var(--text-color-secondary)"
        >
          {{ fretFrom() + fi }}
        </text>
      }

      <!-- Highlighted positions -->
      @for (pos of highlightedPositions(); track pos.string + '-' + pos.fret) {
        <circle
          [attr.cx]="posX(pos)"
          [attr.cy]="stringY(pos.string)"
          r="11"
          [attr.fill]="isOpenRing(pos) ? 'transparent' : highlightColor()"
          [attr.stroke]="isOpenRing(pos) ? highlightColor() : 'var(--surface-card)'"
          stroke-width="2"
        />
      }

      <!-- Overlay slot: consumers project richer markers positioned via the
           public geometry methods (fretX/fretMidX/stringY) of this component. -->
      <ng-content />
    </svg>
  `,
})
export class FretboardSvgComponent {
  readonly fretFrom = input.required<number>()
  readonly fretTo = input.required<number>()
  readonly strings = input.required<number[]>()
  readonly highlightedPositions = input<FretboardPosition[]>([])
  readonly highlightColor = input<string>('var(--primary-color)')
  /** Show string-name labels (e B G D A E) on the left. */
  readonly showStringNames = input<boolean>(true)
  /** Render open strings (fret 0) as a hollow ring instead of a filled dot. */
  readonly openStringAsRing = input<boolean>(true)
  /** Horizontal spacing between fret lines (px). */
  readonly fretSpacing = input<number>(50)
  /** Vertical spacing between string lines (px). */
  readonly stringSpacing = input<number>(28)
  /** Left padding (px). Consumers that render markers left of the nut (e.g. open
   *  strings) widen this to reserve room. */
  readonly padH = input<number>(40)
  /**
   * Force the thick nut on/off at the left edge. When `null`, the nut is drawn
   * automatically whenever the window starts at the open position (fret 0).
   */
  readonly showNut = input<boolean | null>(null)

  readonly padV = 20

  readonly sortedStrings = computed(() => [...this.strings()].sort((a, b) => a - b))
  readonly spaceSpan = computed(() => this.fretTo() - this.fretFrom())
  // One column per fret (fretFrom..fretTo) => spaceSpan + 1 columns.
  readonly fretIndices = computed(() => Array.from({ length: this.spaceSpan() + 1 }, (_, i) => i))
  // Vertical fret lines bound every column => one more line than columns.
  readonly fretLineIndices = computed(() =>
    Array.from({ length: this.spaceSpan() + 2 }, (_, i) => i),
  )
  readonly svgWidth = computed(() => this.padH() * 2 + (this.spaceSpan() + 1) * this.fretSpacing())
  readonly svgHeight = computed(
    () => this.padV * 2 + this.stringSpacing() * (this.strings().length - 1) + 20,
  )

  fretX(fretIndex: number): number {
    return this.padH() + fretIndex * this.fretSpacing()
  }

  fretMidX(fretIndex: number): number {
    return this.fretX(fretIndex) + this.fretSpacing() / 2
  }

  stringY(stringNum: number): number {
    const idx = this.sortedStrings().indexOf(stringNum)
    return this.padV + idx * this.stringSpacing()
  }

  isNutLine(fretLineIndex: number): boolean {
    if (fretLineIndex !== 0) return false
    return this.showNut() ?? this.fretFrom() === 0
  }

  posX(pos: FretboardPosition): number {
    return this.fretMidX(pos.fret - this.fretFrom())
  }

  isOpenRing(pos: FretboardPosition): boolean {
    return this.openStringAsRing() && pos.fret === 0
  }

  isMarkerFret(fret: number): boolean {
    return FRET_MARKERS.has(fret)
  }

  isDoubleDotFret(fret: number): boolean {
    return DOUBLE_DOT_FRETS.has(fret)
  }

  stringName(stringNum: number): string {
    return STRING_NAMES[stringNum] ?? String(stringNum)
  }
}
