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

export interface FretboardMarker {
  string: number
  fret: number
  /** Marker outline. 'square' is used for e.g. scale-root notes. Default 'circle'. */
  shape?: 'circle' | 'square'
  /** Filled dot vs. hollow ring. Labels only render when filled !== false. Default true. */
  filled?: boolean
  label?: string
  color?: string
}

const STRING_NAMES: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
const FRET_MARKERS = new Set([3, 5, 7, 9, 15, 17, 19, 21])
const DOUBLE_DOT_FRETS = new Set([12, 24])
const DEFAULT_COLOR = 'var(--primary-color)'
const LABEL_TEXT_COLOR = '#0f172a'
const STRING_STROKE_WIDTH = 1.5
// Maximized Execution Mode (issue #375): never scale a diagram past 4x its
// normal preset, so a wide monitor showing very few frets doesn't blow up
// into an absurdly oversized diagram.
const MAX_FRETBOARD_SCALE = 4

const SIZE_PRESETS: Record<
  'sm' | 'md' | 'lg',
  {
    fretSpacing: number
    stringSpacing: number
    dotRadius: number
    fretMarkerRadius: number
    openStringGap: number
    padRight: number
    padV: number
  }
> = {
  sm: {
    fretSpacing: 28,
    stringSpacing: 16,
    dotRadius: 7,
    fretMarkerRadius: 3,
    openStringGap: 24,
    padRight: 20,
    padV: 20,
  },
  md: {
    fretSpacing: 40,
    stringSpacing: 22,
    dotRadius: 9,
    fretMarkerRadius: 4,
    openStringGap: 34,
    padRight: 28,
    padV: 20,
  },
  lg: {
    fretSpacing: 52,
    stringSpacing: 28,
    dotRadius: 11,
    fretMarkerRadius: 5,
    openStringGap: 44,
    padRight: 36,
    padV: 20,
  },
}

/**
 * Presentational fretboard diagram. Renders string lines, fret lines, position
 * markers, fret numbers, string names, and a caller-supplied set of note
 * markers (`markers`). Open strings (fret 0) are always drawn in a reserved
 * gutter to the left of the nut, never as a column inside the fret grid —
 * this is unconditional (an open string is not a fret) and not configurable.
 * See ADR-0041.
 *
 * Shared component intended for reuse across every fretboard-based exercise
 * type and library diagram (fretboard_notes, fretboard_sweep, scale
 * fingerings). Consumers pass plain marker data; they never touch SVG or
 * geometry.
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

      <!-- Fret lines (including the nut) — painted first, underneath the
           strings, so string lines render as clean unbroken lines instead of
           being visibly notched at every fret crossing. -->
      @for (fi of fretLineIndices(); track fi) {
        @if (isNutLine(fi)) {
          <line
            [attr.x1]="fretX(fi)"
            [attr.y1]="neckTopY()"
            [attr.x2]="fretX(fi)"
            [attr.y2]="neckBottomY()"
            stroke="var(--surface-border)"
            stroke-linecap="butt"
            [attr.stroke-width]="11"
          />
        } @else {
          <line
            [attr.x1]="fretX(fi)"
            [attr.y1]="neckTopY()"
            [attr.x2]="fretX(fi)"
            [attr.y2]="neckBottomY()"
            stroke="var(--surface-border)"
            [attr.stroke-width]="1"
          />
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
          [attr.stroke-width]="stringStrokeWidth"
        />
      }

      <!-- Fret markers -->
      @for (fi of fretIndices(); track fi) {
        @if (
          isMarkerFret(visibleFretFrom() + fi) &&
          !isDoubleDotFret(visibleFretFrom() + fi) &&
          hasStringPair(3, 4)
        ) {
          <circle
            [attr.cx]="fretMidX(fi)"
            [attr.cy]="pairMidY(3, 4)"
            [attr.r]="fretMarkerRadius()"
            fill="var(--text-color)"
            fill-opacity="0.4"
          />
        }
        @if (isDoubleDotFret(visibleFretFrom() + fi)) {
          @if (hasStringPair(5, 4)) {
            <circle
              [attr.cx]="fretMidX(fi)"
              [attr.cy]="pairMidY(5, 4)"
              [attr.r]="fretMarkerRadius()"
              fill="var(--text-color)"
              fill-opacity="0.4"
            />
          }
          @if (hasStringPair(3, 2)) {
            <circle
              [attr.cx]="fretMidX(fi)"
              [attr.cy]="pairMidY(3, 2)"
              [attr.r]="fretMarkerRadius()"
              fill="var(--text-color)"
              fill-opacity="0.4"
            />
          }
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
          {{ visibleFretFrom() + fi }}
        </text>
      }

      <!-- Note markers -->
      @for (m of markers(); track m.string + '-' + m.fret) {
        <g [attr.transform]="'translate(' + markerX(m) + ',' + stringY(m.string) + ')'">
          @if (m.shape === 'square') {
            <rect
              [attr.x]="-dotRadius()"
              [attr.y]="-dotRadius()"
              [attr.width]="dotRadius() * 2"
              [attr.height]="dotRadius() * 2"
              rx="3"
              [attr.fill]="isFilled(m) ? markerColor(m) : 'transparent'"
              [attr.stroke]="isFilled(m) ? 'none' : markerColor(m)"
              stroke-width="2"
            />
          } @else {
            <circle
              [attr.r]="dotRadius()"
              [attr.fill]="isFilled(m) ? markerColor(m) : 'transparent'"
              [attr.stroke]="isFilled(m) ? 'none' : markerColor(m)"
              stroke-width="2"
            />
          }
          @if (isFilled(m) && m.label) {
            <text
              y="1"
              text-anchor="middle"
              dominant-baseline="middle"
              font-size="9"
              font-weight="600"
              [attr.fill]="labelTextColor"
            >
              {{ m.label }}
            </text>
          }
        </g>
      }
    </svg>
  `,
})
export class FretboardSvgComponent implements OnInit, OnDestroy {
  readonly fretFrom = input.required<number>()
  readonly fretTo = input.required<number>()
  readonly strings = input.required<number[]>()
  readonly markers = input<FretboardMarker[]>([])
  /** Show string-name labels (e B G D A E) on the left. */
  readonly showStringNames = input<boolean>(true)
  /** Overall scale of the diagram — controls fret/string spacing, marker radius, and
   *  open-string gutter width. */
  readonly size = input<'sm' | 'md' | 'lg'>('md')
  /**
   * Force the thick nut on/off at the left edge. When `null`, the nut is drawn
   * automatically whenever the fret grid starts at fret 1 (i.e. `fretFrom` is 0 or 1).
   */
  readonly showNut = input<boolean | null>(null)
  /** Maximized Execution Mode (issue #375) — grows the diagram to fill 90% of
   *  the real available container width instead of staying at its normal
   *  fixed `size` preset. Only meaningful while `true`; ignored otherwise. */
  readonly maximized = input<boolean>(false)

  readonly labelTextColor = LABEL_TEXT_COLOR

  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private resizeObserver: ResizeObserver | null = null
  /** Real available width of the host's parent container, tracked via
   *  ResizeObserver — not window.innerWidth (would ignore page padding and
   *  could overflow) and not the host's own width (would create a circular
   *  feedback loop, since the host's rendered width already reflects
   *  whatever size the SVG currently is). */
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

  readonly basePreset = computed(() => SIZE_PRESETS[this.size()])

  /** Mirrors the svgWidth formula below, but always at the unscaled base
   *  preset — deliberately never reads `scale()`, so `scale` can safely
   *  depend on this without a circular computed graph. */
  private readonly unscaledSvgWidth = computed(() => {
    const preset = this.basePreset()
    const hasGutter = this.fretFrom() === 0
    const padLeft = hasGutter ? preset.openStringGap + preset.dotRadius + 10 : preset.padRight
    const spaceSpan = this.fretTo() - (hasGutter ? 1 : this.fretFrom())
    return padLeft + preset.padRight + (spaceSpan + 1) * preset.fretSpacing
  })

  readonly scale = computed(() => {
    if (!this.maximized()) return 1
    const available = this.containerWidth()
    if (!available) return 1
    const unscaled = this.unscaledSvgWidth()
    if (unscaled <= 0) return 1
    return Math.min(MAX_FRETBOARD_SCALE, Math.max(1, (available * 0.9) / unscaled))
  })

  /** Every other computed below reads from `preset()` exactly as before this
   *  feature existed — they never change, they just receive already-scaled
   *  numbers when maximized. */
  readonly preset = computed(() => {
    const base = this.basePreset()
    const s = this.scale()
    if (s === 1) return base
    return {
      fretSpacing: base.fretSpacing * s,
      stringSpacing: base.stringSpacing * s,
      dotRadius: base.dotRadius * s,
      fretMarkerRadius: base.fretMarkerRadius * s,
      openStringGap: base.openStringGap * s,
      padRight: base.padRight * s,
      padV: base.padV * s,
    }
  })
  /** Vertical margin above the first string and below the last — must scale
   *  with `dotRadius` (issue #378 follow-up): a marker on an outermost string
   *  is centred exactly `padV` from the SVG's own top/bottom edge, so a fixed
   *  padV got visibly clipped by the canvas edge once Maximized Fretboard
   *  Sizing (#375) grew the marker radius past it. */
  readonly padV = computed(() => this.preset().padV)
  readonly fretSpacing = computed(() => this.preset().fretSpacing)
  readonly stringSpacing = computed(() => this.preset().stringSpacing)
  readonly dotRadius = computed(() => this.preset().dotRadius)
  readonly fretMarkerRadius = computed(() => this.preset().fretMarkerRadius)
  readonly openStringGap = computed(() => this.preset().openStringGap)

  /** An open string (fret 0) is only representable when the range includes it. */
  readonly hasOpenGutter = computed(() => this.fretFrom() === 0)
  /** The fret grid itself never has a "fret 0" column — open strings live in the gutter. */
  readonly visibleFretFrom = computed(() => (this.hasOpenGutter() ? 1 : this.fretFrom()))
  readonly padLeft = computed(() =>
    this.hasOpenGutter() ? this.openStringGap() + this.dotRadius() + 10 : this.preset().padRight,
  )
  readonly padRight = computed(() => this.preset().padRight)

  readonly sortedStrings = computed(() => [...this.strings()].sort((a, b) => a - b))
  readonly stringStrokeWidth = STRING_STROKE_WIDTH
  /** Vertical extent of the neck itself — the fret grid and nut end exactly at
   *  the outermost drawn strings, never at the SVG canvas edge (which reserves
   *  extra bottom margin for fret-number labels). Extended by half the string
   *  stroke width so the nut/fret lines fully cover the strings' own rendered
   *  thickness instead of stopping at their centreline, and rounded to whole
   *  pixels (floor/ceil, so the covered range only ever grows) — fractional
   *  coordinates make two independently-antialiased shapes blend slightly
   *  differently at a shared edge, letting a hairline of whatever is
   *  underneath show through. */
  readonly neckTopY = computed(() =>
    Math.floor(this.stringY(this.sortedStrings()[0]) - this.stringStrokeWidth / 2),
  )
  readonly neckBottomY = computed(() =>
    Math.ceil(
      this.stringY(this.sortedStrings()[this.sortedStrings().length - 1]) +
        this.stringStrokeWidth / 2,
    ),
  )
  readonly spaceSpan = computed(() => this.fretTo() - this.visibleFretFrom())
  // One column per fret (visibleFretFrom..fretTo) => spaceSpan + 1 columns.
  readonly fretIndices = computed(() => Array.from({ length: this.spaceSpan() + 1 }, (_, i) => i))
  // Vertical fret lines bound every column => one more line than columns.
  readonly fretLineIndices = computed(() =>
    Array.from({ length: this.spaceSpan() + 2 }, (_, i) => i),
  )
  readonly svgWidth = computed(
    () => this.padLeft() + this.padRight() + (this.spaceSpan() + 1) * this.fretSpacing(),
  )
  readonly svgHeight = computed(
    () => this.padV() * 2 + this.stringSpacing() * (this.strings().length - 1) + 20,
  )

  fretX(fretIndex: number): number {
    return this.padLeft() + fretIndex * this.fretSpacing()
  }

  fretMidX(fretIndex: number): number {
    return this.fretX(fretIndex) + this.fretSpacing() / 2
  }

  stringY(stringNum: number): number {
    const idx = this.sortedStrings().indexOf(stringNum)
    return this.padV() + idx * this.stringSpacing()
  }

  isNutLine(fretLineIndex: number): boolean {
    if (fretLineIndex !== 0) return false
    return this.showNut() ?? this.visibleFretFrom() === 1
  }

  /** X coordinate of a marker. Open strings sit in the gutter to the left of the
   *  nut; fretted notes are centred in their grid cell. */
  markerX(m: FretboardMarker): number {
    if (m.fret === 0) return this.fretX(0) - this.openStringGap()
    return this.fretMidX(m.fret - this.visibleFretFrom())
  }

  isFilled(m: FretboardMarker): boolean {
    return m.filled !== false
  }

  markerColor(m: FretboardMarker): string {
    return m.color ?? DEFAULT_COLOR
  }

  isMarkerFret(fret: number): boolean {
    return FRET_MARKERS.has(fret)
  }

  isDoubleDotFret(fret: number): boolean {
    return DOUBLE_DOT_FRETS.has(fret)
  }

  /** Whether both strings of a fret-marker pair are actually drawn. Fret markers
   *  are anchored to fixed physical string pairs (3-4 for single dots, 5-4 and
   *  3-2 for the double dot) regardless of which strings this diagram happens to
   *  show — a marker whose pair isn't fully drawn is simply omitted, never
   *  repositioned against whatever strings are visible. */
  hasStringPair(a: number, b: number): boolean {
    return this.strings().includes(a) && this.strings().includes(b)
  }

  pairMidY(a: number, b: number): number {
    return (this.stringY(a) + this.stringY(b)) / 2
  }

  stringName(stringNum: number): string {
    return STRING_NAMES[stringNum] ?? String(stringNum)
  }
}
