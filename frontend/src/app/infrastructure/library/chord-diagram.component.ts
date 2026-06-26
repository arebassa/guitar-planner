import { Component, ElementRef, Input, OnChanges, ViewChild } from '@angular/core'
import type { ChordFingeringData } from '../../domain/chord-fingering'

const FRET_ROWS = 5

@Component({
  selector: 'app-chord-diagram',
  standalone: true,
  styles: [':host { display: block; width: 100%; }'],
  template: `<div #diagram style="width: 100%; border-radius: 4px; overflow: hidden;"></div>`,
})
export class ChordDiagramComponent implements OnChanges {
  @Input({ required: true }) fingeringData!: ChordFingeringData
  @ViewChild('diagram', { static: true }) diagramRef!: ElementRef<HTMLDivElement>

  ngOnChanges(): void {
    void this.render()
  }

  private async render(): Promise<void> {
    if (!this.diagramRef?.nativeElement) return
    const { SVGuitarChord, OPEN, SILENT } = await import('svguitar')
    const { startFret, strings, barre } = this.fingeringData

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fingers: any[] = strings.map((s, i) => {
      const sn = i + 1
      if (s.type === 'fret') return [sn, s.fret - startFret + 1]
      if (s.type === 'open') return [sn, OPEN]
      return [sn, SILENT]
    })

    const barres = barre
      ? [
          {
            fret: barre.fret - startFret + 1,
            fromString: barre.fromString,
            toString: barre.toString,
          },
        ]
      : []

    const el = this.diagramRef.nativeElement
    el.innerHTML = ''
    new SVGuitarChord(el)
      .chord({ fingers, barres })
      .configure({
        strings: 6,
        frets: FRET_ROWS,
        position: startFret,
        backgroundColor: '#f5f5f5',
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
