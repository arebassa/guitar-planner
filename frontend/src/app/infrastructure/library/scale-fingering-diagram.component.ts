import { Component, Input, OnChanges } from '@angular/core'
import { CommonModule } from '@angular/common'
import type { ScaleFingering, ScalePosition, ScaleDisplayMode, ScaleType } from '../../domain/scale'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'

// Standard EADGBE tuning: string index 0 = string 6 (low E), index 5 = string 1 (high e)
// String 1 (high e) = E4, String 2 = B3, String 3 = G3, String 4 = D3, String 5 = A2, String 6 = E2
const OPEN_NOTE_SEMITONES = [4, 11, 7, 2, 9, 4] // strings 1–6 (E4=4, B=11, G=7, D=2, A=9, E2=4)

const INTERVALS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

function noteAtPosition(str: number, fret: number): ChromaticRoot {
  const open = OPEN_NOTE_SEMITONES[str - 1]
  const semitone = (open + fret) % 12
  return CHROMATIC_ROOTS[semitone]
}

function intervalFromRoot(root: ChromaticRoot, str: number, fret: number): string {
  const rootIdx = CHROMATIC_ROOTS.indexOf(root)
  const noteIdx = CHROMATIC_ROOTS.indexOf(noteAtPosition(str, fret))
  const interval = (noteIdx - rootIdx + 12) % 12
  return INTERVALS[interval]
}

const FRET_MARKERS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21])
const DOUBLE_DOT_FRETS = new Set([12, 24])

@Component({
  selector: 'app-scale-fingering-diagram',
  standalone: true,
  imports: [CommonModule],
  template: `<svg
    [attr.viewBox]="viewBox"
    [attr.width]="svgWidth"
    [attr.height]="svgHeight"
    xmlns="http://www.w3.org/2000/svg"
  >
    <g [attr.transform]="'translate(' + PAD_LEFT + ',' + PAD_TOP + ')'">
      <!-- Fret lines -->
      @for (fi of fretIndices; track fi) {
        @if (fi === 0 && showsNut) {
          <line
            [attr.x1]="fi * FRET_W"
            [attr.y1]="5"
            [attr.x2]="fi * FRET_W"
            [attr.y2]="(STRINGS - 1) * STRING_H - 5"
            stroke="var(--text-color-secondary, #94a3b8)"
            stroke-linecap="square"
            [attr.stroke-width]="11"
          />
        } @else {
          <line
            [attr.x1]="fi * FRET_W"
            [attr.y1]="0"
            [attr.x2]="fi * FRET_W"
            [attr.y2]="(STRINGS - 1) * STRING_H"
            stroke="var(--surface-border, #334155)"
            [attr.stroke-width]="2"
          />
        }
      }
      <!-- String lines -->
      @for (si of stringIndices; track si) {
        <line
          [attr.x1]="0"
          [attr.y1]="si * STRING_H"
          [attr.x2]="visibleFretCount * FRET_W"
          [attr.y2]="si * STRING_H"
          stroke="var(--text-color-secondary, #94a3b8)"
          stroke-width="1"
        />
      }
      <!-- Fret markers (dots between strings 3 & 4) -->
      @for (fi of fretIndices.slice(0, -1); track fi) {
        @if (showMarker(fi)) {
          @if (isDoubleDot(fi)) {
            <circle
              [attr.cx]="fi * FRET_W + FRET_W / 2"
              [attr.cy]="STRING_H"
              r="4"
              fill="var(--text-muted, #475569)"
            />
            <circle
              [attr.cx]="fi * FRET_W + FRET_W / 2"
              [attr.cy]="3 * STRING_H"
              r="4"
              fill="var(--text-muted, #475569)"
            />
          } @else {
            <circle
              [attr.cx]="fi * FRET_W + FRET_W / 2"
              [attr.cy]="2 * STRING_H"
              r="4"
              fill="var(--text-muted, #475569)"
            />
          }
        }
      }
      <!-- Fret numbers -->
      @for (fi of fretIndices.slice(0, -1); track fi) {
        <text
          [attr.x]="fi * FRET_W + FRET_W / 2"
          [attr.y]="(STRINGS - 1) * STRING_H + 18"
          text-anchor="middle"
          font-size="10"
          fill="var(--text-color-secondary, #94a3b8)"
        >
          {{ visibleStartFret + fi }}
        </text>
      }
      <!-- Active positions -->
      @for (pos of positions; track pos.string + '-' + pos.fret) {
        @if (isVisible(pos)) {
          <g [attr.transform]="posTransform(pos)">
            @if (pos.isRoot) {
              <rect
                [attr.x]="-DOT_R"
                [attr.y]="-DOT_R"
                [attr.width]="DOT_R * 2"
                [attr.height]="DOT_R * 2"
                rx="3"
                [attr.fill]="'var(--primary-color, #22d3ee)'"
              />
            } @else {
              <circle [attr.r]="DOT_R" fill="var(--text-color, #e2e8f0)" />
            }
            @if (dotLabel(pos); as lbl) {
              <text
                y="1"
                text-anchor="middle"
                dominant-baseline="middle"
                font-size="9"
                font-weight="600"
                [attr.fill]="pos.isRoot ? '#0f172a' : '#0f172a'"
              >
                {{ lbl }}
              </text>
            }
          </g>
        }
      }
    </g>
  </svg>`,
})
export class ScaleFingeringDiagramComponent implements OnChanges {
  @Input({ required: true }) fingering!: ScaleFingering
  @Input() displayMode: ScaleDisplayMode = 'empty'
  @Input() root: ChromaticRoot = 'C'
  @Input() scaleType: ScaleType | null = null
  @Input() size: 'sm' | 'md' | 'lg' = 'md'

  readonly OPEN_STRING_GAP = 34
  readonly PAD_TOP = 18
  readonly PAD_BOTTOM = 24
  readonly STRINGS = 6
  readonly DOT_R = 9

  FRET_W = 40
  STRING_H = 22

  get startFret(): number {
    return this.fingering?.startFret ?? 0
  }
  get fretCount(): number {
    return this.fingering?.fretSpan ?? 5
  }
  get visibleStartFret(): number {
    return this.startFret === 0 ? 1 : this.startFret
  }
  get visibleFretCount(): number {
    return this.startFret === 0 ? Math.max(1, this.fretCount - 1) : this.fretCount
  }
  get PAD_LEFT(): number {
    return this.startFret === 0 ? this.OPEN_STRING_GAP + this.DOT_R + 10 : 24
  }
  get showsNut(): boolean {
    return this.visibleStartFret === 1
  }
  get positions(): ScalePosition[] {
    return this.fingering?.positions ?? []
  }

  get fretIndices(): number[] {
    return Array.from({ length: this.visibleFretCount + 1 }, (_, i) => i)
  }
  get stringIndices(): number[] {
    return Array.from({ length: this.STRINGS }, (_, i) => i)
  }

  get svgWidth(): number {
    return this.PAD_LEFT + this.visibleFretCount * this.FRET_W + 20
  }
  get svgHeight(): number {
    return this.PAD_TOP + (this.STRINGS - 1) * this.STRING_H + this.PAD_BOTTOM
  }
  get viewBox(): string {
    return `0 0 ${this.svgWidth} ${this.svgHeight}`
  }

  ngOnChanges(): void {
    if (this.size === 'sm') {
      this.FRET_W = 28
      this.STRING_H = 16
    } else if (this.size === 'lg') {
      this.FRET_W = 52
      this.STRING_H = 28
    } else {
      this.FRET_W = 40
      this.STRING_H = 22
    }
  }

  showMarker(fi: number): boolean {
    const fretNum = this.visibleStartFret + fi
    return FRET_MARKERS.has(fretNum)
  }

  isDoubleDot(fi: number): boolean {
    return DOUBLE_DOT_FRETS.has(this.visibleStartFret + fi)
  }

  isVisible(pos: ScalePosition): boolean {
    if (pos.fret === 0) return this.startFret === 0
    const fretOffset = pos.fret - this.visibleStartFret
    return fretOffset >= 0 && fretOffset < this.visibleFretCount
  }

  posTransform(pos: ScalePosition): string {
    const x =
      pos.fret === 0
        ? -this.OPEN_STRING_GAP
        : (pos.fret - this.visibleStartFret) * this.FRET_W + this.FRET_W / 2
    const y = (pos.string - 1) * this.STRING_H
    return `translate(${x}, ${y})`
  }

  dotLabel(pos: ScalePosition): string | null {
    if (this.displayMode === 'empty') return null
    if (this.displayMode === 'finger') return pos.finger?.toString() ?? null
    if (this.displayMode === 'note') return noteAtPosition(pos.string, pos.fret)
    if (this.displayMode === 'interval') return intervalFromRoot(this.root, pos.string, pos.fret)
    return null
  }
}
