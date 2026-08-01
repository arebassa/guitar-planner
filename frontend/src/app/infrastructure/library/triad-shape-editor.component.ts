import { Component, Input, OnChanges, SimpleChanges, computed, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TriadShapeDiagramComponent } from './triad-shape-diagram.component'
import { stringsOfSet, type TriadShape, type TriadShapeNote } from '../../domain/triad-shape'

const ML = 24
const SS = 40
const FS = 36
const NR = 9
const FRET_ROWS = 5
const SVG_W = ML + 2 * SS + 20
const SVG_H = FRET_ROWS * FS + 12
const CELL_W = SS - 4
const CELL_H = FS - 4

/**
 * Interactive grid editor for one TriadShape's 3 relative fret offsets.
 * Simpler than ChordFingeringEditorComponent: no open/muted toggle, no
 * barre, no label/startFret fields — a movable triad shape always has
 * exactly 3 sounding notes (one per string in its stringSet), never open/
 * muted as a stored state (see library-triad-shapes-page.spec.md's Purpose
 * for why "open" doesn't generalize to a movable shape). Clicking a cell
 * always sets that exact offset for that string — no toggle/cycle.
 */
@Component({
  selector: 'app-triad-shape-editor',
  standalone: true,
  imports: [TranslatePipe, TriadShapeDiagramComponent],
  styles: [
    `
      .editor-wrap {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        flex-wrap: wrap;
      }

      .editor-grid-wrap {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .editor-grid {
        display: block;
        overflow: visible;
        user-select: none;
      }

      .hint {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        opacity: 0.7;
        max-width: 200px;
      }

      .preview-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
    `,
  ],
  template: `
    <div class="editor-wrap">
      <div class="editor-grid-wrap">
        <svg
          class="editor-grid"
          [attr.viewBox]="'0 0 ' + svgW + ' ' + svgH"
          [attr.width]="svgW"
          [attr.height]="svgH"
        >
          @for (string of strings(); track string; let i = $index) {
            <line
              [attr.x1]="stringX(i)"
              [attr.y1]="0"
              [attr.x2]="stringX(i)"
              [attr.y2]="svgH"
              stroke="var(--text-color)"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
              opacity="0.85"
            />
          }
          @for (row of fretRows; track row) {
            <line
              [attr.x1]="ml"
              [attr.y1]="offsetY(row)"
              [attr.x2]="svgW"
              [attr.y2]="offsetY(row)"
              stroke="var(--text-color)"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
              opacity="0.4"
            />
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
          @for (note of notes(); track note.string) {
            <circle
              [attr.cx]="stringX(stringIndex(note.string))"
              [attr.cy]="offsetY(note.fretOffset)"
              [attr.r]="nr"
              fill="var(--primary-color)"
              stroke="none"
            />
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
          @for (string of strings(); track string; let stringIdx = $index) {
            @for (row of fretRows; track row) {
              <rect
                [attr.x]="stringX(stringIdx) - cellW / 2"
                [attr.y]="offsetY(row) - cellH / 2"
                [attr.width]="cellW"
                [attr.height]="cellH"
                fill="transparent"
                style="cursor: pointer"
                (click)="setOffset(string, row)"
              />
            }
          }
        </svg>
        <p class="hint">{{ 'library.triad_shape_editor.hint' | translate }}</p>
      </div>

      <div class="preview-wrap">
        <label>{{ 'library.triad_shape_editor.preview' | translate }}</label>
        <app-triad-shape-diagram [shape]="previewShape()" size="normal" />
      </div>
    </div>
  `,
})
export class TriadShapeEditorComponent implements OnChanges {
  @Input({ required: true }) shape!: TriadShape

  readonly ml = ML
  readonly nr = NR
  readonly svgW = SVG_W
  readonly svgH = SVG_H
  readonly cellW = CELL_W
  readonly cellH = CELL_H
  readonly fretRows = Array.from({ length: FRET_ROWS }, (_, i) => i)

  readonly notes = signal<TriadShapeNote[]>([])

  readonly previewShape = computed<TriadShape>(() => ({ ...this.shape, notes: this.notes() }))

  strings(): number[] {
    return stringsOfSet(this.shape.stringSet)
  }

  stringIndex(string: number): number {
    return this.strings().indexOf(string)
  }

  stringX(index: number): number {
    return ML + index * SS
  }

  offsetY(offset: number): number {
    return offset * FS + FS / 2
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['shape']) {
      this.notes.set(changes['shape'].currentValue.notes.map((n: TriadShapeNote) => ({ ...n })))
    }
  }

  setOffset(string: number, fretOffset: number): void {
    this.notes.update((current) =>
      current.map((n) => (n.string === string ? { ...n, fretOffset } : n)),
    )
  }

  extractNotes(): TriadShapeNote[] {
    return this.notes()
  }
}
