import { Component, Input } from '@angular/core'
import { CommonModule } from '@angular/common'
import type { ScaleFingering, ScalePosition, ScaleDisplayMode, ScaleType } from '../../domain/scale'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'

// Standard EADGBE tuning: string index 0 = string 6 (low E), index 5 = string 1 (high e)
// String 1 (high e) = E4, String 2 = B3, String 3 = G3, String 4 = D3, String 5 = A2, String 6 = E2
const OPEN_NOTE_SEMITONES = [4, 11, 7, 2, 9, 4] // strings 1–6 (E4=4, B=11, G=7, D=2, A=9, E2=4)

const INTERVALS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

const ALL_STRINGS = [1, 2, 3, 4, 5, 6]
const ROOT_COLOR = 'var(--primary-color, #22d3ee)'
const NOTE_COLOR = 'var(--text-color, #e2e8f0)'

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
 * Renders a single scale fingering via the shared {@link FretboardSvgComponent}.
 * Owns only scale-specific domain logic (which positions are in range, note/
 * interval labels); all rendering — including open strings, root markers, and
 * geometry — is delegated to the shared component. See ADR-0041.
 */
@Component({
  selector: 'app-scale-fingering-diagram',
  standalone: true,
  imports: [CommonModule, FretboardSvgComponent],
  styles: [
    `
      /* Own host stretches to fill its parent's width (see
       * scales-execution.component.ts's .fingering-block comment) so
       * FretboardSvgComponent's ResizeObserver — which observes *this*
       * element as its parent — measures the real available width, not a
       * shrink-wrapped one. justify-content centers the diagram within that
       * width exactly like the other 3 app-fretboard-svg consumers already
       * do (fretboard_notes' .fretboard-wrap, fretboard_sweep's
       * .fretboard-section, Guitar Pro's .gp-heatmap).
       */
      :host {
        display: flex;
        justify-content: center;
      }
    `,
  ],
  template: `<app-fretboard-svg
    [fretFrom]="startFret"
    [fretTo]="fretTo"
    [strings]="ALL_STRINGS"
    [showStringNames]="false"
    [size]="size"
    [markers]="markers"
    [maximized]="maximized"
  />`,
})
export class ScaleFingeringDiagramComponent {
  @Input({ required: true }) fingering!: ScaleFingering
  @Input() displayMode: ScaleDisplayMode = 'empty'
  @Input() root: ChromaticRoot = 'C'
  @Input() scaleType: ScaleType | null = null
  @Input() size: 'sm' | 'md' | 'lg' = 'md'
  @Input() maximized = false

  readonly ALL_STRINGS = ALL_STRINGS

  get startFret(): number {
    return this.fingering?.startFret ?? 0
  }
  get fretCount(): number {
    return this.fingering?.fretSpan ?? 5
  }
  get fretTo(): number {
    return this.startFret + this.fretCount - 1
  }
  get positions(): ScalePosition[] {
    return this.fingering?.positions ?? []
  }

  get markers(): FretboardMarker[] {
    return this.positions.filter((pos) => this.isVisible(pos)).map((pos) => this.toMarker(pos))
  }

  isVisible(pos: ScalePosition): boolean {
    if (pos.fret === 0) return this.startFret === 0
    return pos.fret >= this.startFret && pos.fret < this.startFret + this.fretCount
  }

  toMarker(pos: ScalePosition): FretboardMarker {
    return {
      string: pos.string,
      fret: pos.fret,
      shape: pos.isRoot ? 'square' : 'circle',
      color: pos.isRoot ? ROOT_COLOR : NOTE_COLOR,
      label: this.dotLabel(pos) ?? undefined,
    }
  }

  dotLabel(pos: ScalePosition): string | null {
    if (this.displayMode === 'empty') return null
    if (this.displayMode === 'finger') return pos.finger?.toString() ?? null
    if (this.displayMode === 'note') return noteAtPosition(pos.string, pos.fret)
    if (this.displayMode === 'interval') return intervalFromRoot(this.root, pos.string, pos.fret)
    return null
  }
}
