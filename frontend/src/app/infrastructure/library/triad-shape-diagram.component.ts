import { Component, computed, input } from '@angular/core'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import type { TriadShape } from '../../domain/triad-shape'

const ALL_STRINGS = [1, 2, 3, 4, 5, 6]
const MIN_FRET_TO = 4 // covers every seeded shape (max span 4) — a display default, not a cap

/**
 * Read-only rendering of one TriadShape's 3 relative fret offsets — a thin
 * wrapper around the shared `FretboardSvgComponent` (ADR-0041), reused as-is
 * rather than hand-drawn: it already renders a real 6-string neck, string
 * names, fret markers, and note labels, and is the same component every
 * other fretboard-based diagram in the app (scales, fretboard_notes, sweep
 * drills) uses — no reason for triad shapes to look inconsistent with them.
 *
 * Always shows all 6 strings (`ALL_STRINGS`, not the shape's own 3) so the
 * shape reads against a real neck — "these 3 strings out of 6" — rather than
 * as an abstract 3-line grid. Purely relative: `fretOffset` values (0, 1,
 * 2...) are passed straight through as the marker's `fret`, so the numbers
 * along the bottom are relative offsets, not real fret positions — there is
 * no root note involved, so no absolute fret ever applies.
 */
@Component({
  selector: 'app-triad-shape-diagram',
  standalone: true,
  imports: [FretboardSvgComponent],
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }
    `,
  ],
  template: `
    <app-fretboard-svg
      [fretFrom]="0"
      [fretTo]="fretTo()"
      [strings]="allStrings"
      [showStringNames]="size() === 'normal'"
      [showNut]="false"
      [size]="size() === 'small' ? 'sm' : 'md'"
      [markers]="markers()"
    />
  `,
})
export class TriadShapeDiagramComponent {
  readonly shape = input.required<TriadShape>()
  readonly size = input<'small' | 'normal'>('normal')

  readonly allStrings = ALL_STRINGS

  readonly fretTo = computed(() =>
    Math.max(MIN_FRET_TO, ...this.shape().notes.map((n) => n.fretOffset)),
  )

  readonly markers = computed<FretboardMarker[]>(() =>
    this.shape().notes.map((n) => ({
      string: n.string,
      fret: n.fretOffset,
      label: this.size() === 'normal' ? String(n.fretOffset) : undefined,
    })),
  )
}
