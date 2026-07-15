import { Component, ElementRef, Input, OnChanges, ViewChild } from '@angular/core'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'

const FRET_ROWS = 5

export type ChordDisplayMode = 'none' | 'note' | 'interval'

// Standard EADGBE tuning: string index 0 = string 6 (low E), index 5 = string 1 (high e).
// Duplicated from ScaleFingeringDiagramComponent rather than extracted into a
// shared utility — matches this codebase's existing precedent of small
// independent duplication across fretboard-related components (see the
// Fretboard Heatmap Label Mode entry in CONTEXT.md).
const OPEN_NOTE_SEMITONES = [4, 11, 7, 2, 9, 4] // strings 1–6 (E4=4, B=11, G=7, D=2, A=9, E2=4)
const INTERVALS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

function noteAtPosition(str: number, fret: number): ChromaticRoot {
  const open = OPEN_NOTE_SEMITONES[str - 1]
  const semitone = (open + fret) % 12
  return CHROMATIC_ROOTS[semitone]
}

function intervalFromRoot(root: ChromaticRoot, str: number, fret: number): string | null {
  const rootIdx = CHROMATIC_ROOTS.indexOf(root)
  if (rootIdx < 0) return null
  const noteIdx = CHROMATIC_ROOTS.indexOf(noteAtPosition(str, fret))
  const interval = (noteIdx - rootIdx + 12) % 12
  return INTERVALS[interval]
}

@Component({
  selector: 'app-chord-diagram',
  standalone: true,
  styles: [
    `
      /* Maximized Fretboard Sizing precedent aside, this diagram's own
       * viewBox height varies with content (svguitar only draws the
       * open/muted-string indicator row when at least one string needs it —
       * a fully-barred fingering has none), so a naive width:100%;
       * height:auto leaves every fingering card a different height. A fixed
       * aspect-ratio (sized for the tallest realistic case: indicator row +
       * nut) plus centering both axes keeps every card's diagram box — and
       * everything below it — aligned regardless of content. issue #379. */
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        aspect-ratio: 0.93;
        width: 100%;
        overflow: hidden;
      }
    `,
  ],
  template: `<div #diagram style="width: 100%;"></div>`,
})
export class ChordDiagramComponent implements OnChanges {
  @Input({ required: true }) fingeringData!: ChordFingeringData
  /** Nota/Intervalo toggle (issue #379) — only meaningful on the library
   *  chord detail page; other consumers leave this at the default. No
   *  "finger" mode: ChordFingeringData doesn't capture finger numbers
   *  (ADR-0024). */
  @Input() displayMode: ChordDisplayMode = 'none'
  /** Chord root, needed for interval labels. Plain string (not the stricter
   *  ChromaticRoot scale type) since Chord.root is just `string | null`. */
  @Input() root: string | null = null
  @ViewChild('diagram', { static: true }) diagramRef!: ElementRef<HTMLDivElement>

  ngOnChanges(): void {
    void this.render()
  }

  private async render(): Promise<void> {
    if (!this.diagramRef?.nativeElement) return
    const { SVGuitarChord, OPEN, SILENT } = await import('svguitar')
    const { startFret, strings, barre } = this.fingeringData
    const labeled = this.displayMode !== 'none'
    const root = this.root as ChromaticRoot

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fingers: any[] = strings.map((s, i) => {
      const sn = i + 1
      if (s.type === 'open') return [sn, OPEN]
      if (s.type === 'muted') return [sn, SILENT]
      const relativeFret = s.fret - startFret + 1
      if (!labeled) return [sn, relativeFret]
      const text =
        this.displayMode === 'interval'
          ? intervalFromRoot(root, sn, s.fret)
          : noteAtPosition(sn, s.fret)
      return text ? [sn, relativeFret, { text }] : [sn, relativeFret]
    })

    // A barre only supports one text label for the whole bar, not one per
    // string, and each string it covers sounds a different note — so
    // whenever a display mode is active, don't draw the barre at all;
    // every string it would have covered already has its own labeled finger
    // entry above (from the `strings` map), which becomes a normal
    // individual dot once no barre is drawn over it. See CONTEXT.md's
    // "ChordFingering" entry.
    const barres =
      barre && !labeled
        ? [
            {
              fret: barre.fret - startFret + 1,
              fromString: barre.fromString,
              toString: barre.toString,
            },
          ]
        : []

    const { BarreChordStyle } = await import('svguitar')
    const el = this.diagramRef.nativeElement
    el.innerHTML = ''
    new SVGuitarChord(el)
      .chord({ fingers, barres })
      .configure({
        strings: 6,
        frets: FRET_ROWS,
        position: startFret,
        backgroundColor: 'transparent',
        // Global fallback color — svguitar's open/muted-string (X/O)
        // indicators always use this specifically (there's no dedicated
        // setting for them), so without it they render in svguitar's own
        // hardcoded near-black default, invisible against a dark card.
        color: 'var(--text-color-secondary)',
        stringColor: 'var(--text-color-secondary)',
        // Brighter than --surface-border (too close to the dark background
        // to read as a neck/fret grid at a glance) but dimmer than the
        // strings, so the grid reads clearly without competing with the
        // finger dots.
        fretColor: 'var(--text-color-secondary)',
        fretLabelColor: 'var(--text-color-secondary)',
        fingerColor: 'var(--primary-color)',
        fingerTextColor: 'var(--primary-color-text)',
        titleColor: 'var(--text-color)',
        // svguitar's default 'rectangle' barre style hardcodes its fill to
        // black internally, ignoring every color setting — 'arc' is the
        // only style that actually respects fingerColor. See issue #379.
        barreChordStyle: BarreChordStyle.ARC,
      })
      .draw()
    // Make the SVG scale responsively inside the container
    const svg = el.querySelector('svg')
    if (svg) {
      svg.style.width = '100%'
      svg.style.height = 'auto'
    }
  }
}
