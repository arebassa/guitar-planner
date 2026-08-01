import { TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { TriadShapeEditorComponent } from './triad-shape-editor.component'
import type { TriadShape } from '../../domain/triad-shape'

const SHAPE: TriadShape = {
  id: 'shape-1',
  quality: 'major',
  stringSet: '4-3-2',
  inversion: 'root',
  notes: [
    { string: 4, fretOffset: 2 },
    { string: 3, fretOffset: 1 },
    { string: 2, fretOffset: 0 },
  ],
  source: 'seed',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

function setup() {
  TestBed.configureTestingModule({
    imports: [TriadShapeEditorComponent],
    providers: [provideTranslateService({ lang: 'es' })],
  })
  const fixture = TestBed.createComponent(TriadShapeEditorComponent)
  fixture.componentRef.setInput('shape', SHAPE)
  fixture.detectChanges()
  return { comp: fixture.componentInstance, fixture }
}

describe('TriadShapeEditorComponent', () => {
  it('seeds notes() from shape.notes on ngOnChanges, including the first change', () => {
    const { comp } = setup()
    expect(comp.notes()).toEqual(SHAPE.notes)
  })

  it('setOffset replaces only the targeted string’s entry, leaves the other 2 untouched', () => {
    const { comp } = setup()
    comp.setOffset(3, 3)
    expect(comp.notes()).toEqual([
      { string: 4, fretOffset: 2 },
      { string: 3, fretOffset: 3 },
      { string: 2, fretOffset: 0 },
    ])
  })

  it('setOffset with the currently-active value is a harmless no-op', () => {
    const { comp } = setup()
    comp.setOffset(2, 0)
    expect(comp.notes()).toEqual(SHAPE.notes)
  })

  it('extractNotes() returns the live notes() value', () => {
    const { comp } = setup()
    comp.setOffset(4, 4)
    expect(comp.extractNotes()).toEqual(comp.notes())
    expect(comp.extractNotes().find((n) => n.string === 4)?.fretOffset).toBe(4)
  })

  it('previewShape() combines the input shape’s identity fields with live notes()', () => {
    const { comp } = setup()
    comp.setOffset(3, 4)
    const preview = comp.previewShape()
    expect(preview.quality).toBe('major')
    expect(preview.stringSet).toBe('4-3-2')
    expect(preview.inversion).toBe('root')
    expect(preview.notes.find((n) => n.string === 3)?.fretOffset).toBe(4)
  })

  describe('geometry helpers', () => {
    it('stringX/offsetY match the diagram component’s own geometry', () => {
      const { comp } = setup()
      expect(comp.stringX(0)).toBe(24)
      expect(comp.stringX(1)).toBe(64)
      expect(comp.offsetY(1) - comp.offsetY(0)).toBe(36)
    })
  })

  it('switching to a different shape resets notes() to the new shape’s own values, not a merge', () => {
    const { comp, fixture } = setup()
    comp.setOffset(4, 4)
    expect(comp.notes().find((n) => n.string === 4)?.fretOffset).toBe(4)

    const otherShape: TriadShape = {
      ...SHAPE,
      id: 'shape-2',
      stringSet: '3-2-1',
      notes: [
        { string: 3, fretOffset: 1 },
        { string: 2, fretOffset: 0 },
        { string: 1, fretOffset: 2 },
      ],
    }
    fixture.componentRef.setInput('shape', otherShape)
    fixture.detectChanges()

    expect(comp.notes()).toEqual(otherShape.notes)
  })
})
