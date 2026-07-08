import { Component, Input, OnChanges } from '@angular/core'
import { CommonModule } from '@angular/common'
import type { ScaleFingering, ScalePosition, ScaleDisplayMode, ScaleType } from '../../domain/scale'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'
import { FretboardSvgComponent } from '../shared/fretboard-svg.component'

// Standard EADGBE tuning: string index 0 = string 6 (low E), index 5 = string 1 (high e)
// String 1 (high e) = E4, String 2 = B3, String 3 = G3, String 4 = D3, String 5 = A2, String 6 = E2
const OPEN_NOTE_SEMITONES = [4, 11, 7, 2, 9, 4] // strings 1–6 (E4=4, B=11, G=7, D=2, A=9, E2=4)

const INTERVALS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

const ALL_STRINGS = [1, 2, 3, 4, 5, 6]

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

/**
 * Renders a single scale fingering as a note overlay on top of the shared
 * {@link FretboardSvgComponent} neck. This component owns only the scale-specific
 * presentation: root markers (rounded squares), regular note dots, per-note
 * labels (finger / note name / interval), and open strings drawn to the left of
 * the nut. All neck geometry (string lines, fret lines, markers, fret numbers,
 * nut) comes from the shared component so it is never duplicated.
 */
@Component({
  selector: 'app-scale-fingering-diagram',
  standalone: true,
  imports: [CommonModule, FretboardSvgComponent],
  template: `<app-fretboard-svg
    #neck
    [fretFrom]="visibleStartFret"
    [fretTo]="fretTo"
    [strings]="ALL_STRINGS"
    [showStringNames]="false"
    [showNut]="showsNut"
    [fretSpacing]="FRET_W"
    [stringSpacing]="STRING_H"
    [padH]="PAD_LEFT"
  >
    <!-- Active positions overlaid on the shared neck. SVG elements use the
         svg: namespace prefix because they are content-projected into the
         shared component's svg, not nested under an svg in this template. -->
    @for (pos of positions; track pos.string + '-' + pos.fret) {
      @if (isVisible(pos)) {
        <svg:g
          [attr.transform]="'translate(' + dotX(pos, neck) + ',' + neck.stringY(pos.string) + ')'"
        >
          @if (pos.isRoot) {
            <svg:rect
              [attr.x]="-DOT_R"
              [attr.y]="-DOT_R"
              [attr.width]="DOT_R * 2"
              [attr.height]="DOT_R * 2"
              rx="3"
              fill="var(--primary-color, #22d3ee)"
            />
          } @else {
            <svg:circle [attr.r]="DOT_R" fill="var(--text-color, #e2e8f0)" />
          }
          @if (dotLabel(pos); as lbl) {
            <svg:text
              y="1"
              text-anchor="middle"
              dominant-baseline="middle"
              font-size="9"
              font-weight="600"
              fill="#0f172a"
            >
              {{ lbl }}
            </svg:text>
          }
        </svg:g>
      }
    }
  </app-fretboard-svg>`,
})
export class ScaleFingeringDiagramComponent implements OnChanges {
  @Input({ required: true }) fingering!: ScaleFingering
  @Input() displayMode: ScaleDisplayMode = 'empty'
  @Input() root: ChromaticRoot = 'C'
  @Input() scaleType: ScaleType | null = null
  @Input() size: 'sm' | 'md' | 'lg' = 'md'

  readonly ALL_STRINGS = ALL_STRINGS
  readonly OPEN_STRING_GAP = 34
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
  get fretTo(): number {
    return this.visibleStartFret + this.visibleFretCount - 1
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

  isVisible(pos: ScalePosition): boolean {
    if (pos.fret === 0) return this.startFret === 0
    const fretOffset = pos.fret - this.visibleStartFret
    return fretOffset >= 0 && fretOffset < this.visibleFretCount
  }

  /** X coordinate of a note, in the shared neck's coordinate space. Open strings
   *  sit in the gap to the left of the nut; fretted notes are centred in their cell. */
  dotX(pos: ScalePosition, neck: FretboardSvgComponent): number {
    if (pos.fret === 0) return neck.fretX(0) - this.OPEN_STRING_GAP
    return neck.fretMidX(pos.fret - this.visibleStartFret)
  }

  dotLabel(pos: ScalePosition): string | null {
    if (this.displayMode === 'empty') return null
    if (this.displayMode === 'finger') return pos.finger?.toString() ?? null
    if (this.displayMode === 'note') return noteAtPosition(pos.string, pos.fret)
    if (this.displayMode === 'interval') return intervalFromRoot(this.root, pos.string, pos.fret)
    return null
  }
}
