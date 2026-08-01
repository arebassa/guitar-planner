import { Component, Input } from '@angular/core'
import { stringsOfSet, type TriadShape } from '../../domain/triad-shape'

const ML = 24 // left margin (offset-row labels)
const SS = 40 // string spacing
const FS = 36 // fret-row spacing
const NR = 9 // note circle radius
const FRET_ROWS = 5
const SVG_W = ML + 2 * SS + 20 // 3 strings = 2 gaps
const SVG_H = FRET_ROWS * FS + 12

/**
 * Read-only rendering of one TriadShape's 3 relative fret offsets — a
 * lightweight custom SVG, not `svguitar` (unlike ChordFingeringEditor's
 * preview): a triad shape has no barre, no open/muted states, and always
 * exactly 3 strings, so svguitar's full chord-grid feature set would be
 * overkill. Purely relative — there is no root note involved, so no
 * absolute fret numbers are ever drawn, only offsets (+0, +1, +2...).
 */
@Component({
  selector: 'app-triad-shape-diagram',
  standalone: true,
  styles: [
    `
      .triad-shape-diagram {
        display: block;
        overflow: visible;
      }

      .triad-shape-diagram--small {
        width: 100%;
        height: 100%;
      }
    `,
  ],
  template: `
    <svg
      class="triad-shape-diagram"
      [class.triad-shape-diagram--small]="size === 'small'"
      [attr.viewBox]="'0 0 ' + svgW + ' ' + svgH"
    >
      @for (string of strings; track string; let i = $index) {
        <line
          [attr.x1]="stringX(i)"
          [attr.y1]="0"
          [attr.x2]="stringX(i)"
          [attr.y2]="svgH"
          stroke="var(--surface-border)"
          stroke-width="1"
        />
      }
      @for (row of fretRows; track row) {
        <line
          [attr.x1]="ml"
          [attr.y1]="offsetY(row)"
          [attr.x2]="svgW"
          [attr.y2]="offsetY(row)"
          stroke="var(--surface-border)"
          stroke-width="1"
        />
        @if (size !== 'small') {
          <text
            [attr.x]="ml - 6"
            [attr.y]="offsetY(row) + 3"
            text-anchor="end"
            font-size="10"
            fill="var(--text-color-secondary)"
          >
            +{{ row }}
          </text>
        }
      }
      @for (note of shape.notes; track note.string) {
        <circle
          [attr.cx]="stringX(stringIndex(note.string))"
          [attr.cy]="offsetY(note.fretOffset)"
          [attr.r]="nr"
          fill="var(--primary-color)"
          stroke="none"
        />
        @if (size !== 'small') {
          <text
            [attr.x]="stringX(stringIndex(note.string))"
            [attr.y]="offsetY(note.fretOffset) + 3"
            text-anchor="middle"
            font-size="9"
            font-weight="700"
            fill="var(--primary-color-text)"
          >
            {{ note.fretOffset }}
          </text>
        }
      }
    </svg>
  `,
})
export class TriadShapeDiagramComponent {
  @Input({ required: true }) shape!: TriadShape
  @Input() size: 'small' | 'normal' = 'normal'

  readonly ml = ML
  readonly nr = NR
  readonly svgW = SVG_W
  readonly svgH = SVG_H
  readonly fretRows = Array.from({ length: FRET_ROWS }, (_, i) => i)

  get strings(): number[] {
    return stringsOfSet(this.shape.stringSet)
  }

  stringIndex(string: number): number {
    return this.strings.indexOf(string)
  }

  stringX(index: number): number {
    return ML + index * SS
  }

  offsetY(offset: number): number {
    return offset * FS + FS / 2
  }
}
