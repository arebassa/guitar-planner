import { TestBed } from '@angular/core/testing'
import { TriadShapeDiagramComponent } from './triad-shape-diagram.component'
import type { TriadShape } from '../../domain/triad-shape'

const SHAPE: TriadShape = {
  id: 'shape-1',
  quality: 'major',
  stringSet: '4-3-2',
  inversion: 'root',
  notes: [
    { string: 2, fretOffset: 0 },
    { string: 4, fretOffset: 2 },
    { string: 3, fretOffset: 1 },
  ],
  source: 'seed',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

function setup(): {
  comp: TriadShapeDiagramComponent
  fixture: ReturnType<typeof TestBed.createComponent>
} {
  TestBed.configureTestingModule({ imports: [TriadShapeDiagramComponent] })
  const fixture = TestBed.createComponent(TriadShapeDiagramComponent)
  fixture.componentRef.setInput('shape', SHAPE)
  fixture.detectChanges()
  return { comp: fixture.componentInstance, fixture }
}

describe('TriadShapeDiagramComponent', () => {
  describe('geometry helpers', () => {
    it('always exposes all 6 strings, low-to-high left-to-right, regardless of the shape', () => {
      const { comp } = setup()
      expect(comp.allStrings).toEqual([6, 5, 4, 3, 2, 1])
      expect(comp.stringX(0)).toBe(24)
      expect(comp.stringX(1)).toBe(64)
      expect(comp.stringX(5)).toBe(224)
    })

    it('offsetY places row +0 above row +1', () => {
      const { comp } = setup()
      expect(comp.offsetY(0)).toBeLessThan(comp.offsetY(1))
      expect(comp.offsetY(1) - comp.offsetY(0)).toBe(36)
    })

    it('stringIndex resolves a string number to its fixed 6-string column index', () => {
      const { comp } = setup()
      expect(comp.stringIndex(6)).toBe(0)
      expect(comp.stringIndex(4)).toBe(2)
      expect(comp.stringIndex(3)).toBe(3)
      expect(comp.stringIndex(2)).toBe(4)
      expect(comp.stringIndex(1)).toBe(5)
    })

    it('isActiveString is true only for the shape’s own 3 strings', () => {
      const { comp } = setup()
      expect(comp.isActiveString(4)).toBe(true)
      expect(comp.isActiveString(3)).toBe(true)
      expect(comp.isActiveString(2)).toBe(true)
      expect(comp.isActiveString(6)).toBe(false)
      expect(comp.isActiveString(5)).toBe(false)
      expect(comp.isActiveString(1)).toBe(false)
    })
  })

  it('renders exactly 3 note circles regardless of shape.notes order', () => {
    const { fixture } = setup()
    const circles = fixture.nativeElement.querySelectorAll('circle')
    expect(circles.length).toBe(3)
  })

  it('always renders all 6 string lines, dimming the ones this shape does not use', () => {
    const { fixture } = setup()
    const lines = [...fixture.nativeElement.querySelectorAll('line')].filter(
      (l: Element) => l.getAttribute('x1') === l.getAttribute('x2'),
    )
    expect(lines.length).toBe(6)
    const opacities = lines.map((l: Element) => l.getAttribute('opacity'))
    expect(opacities.filter((o) => o === '0.9').length).toBe(3)
    expect(opacities.filter((o) => o === '0.3').length).toBe(3)
  })

  it('small variant omits offset-row labels and in-circle numbers', () => {
    TestBed.configureTestingModule({ imports: [TriadShapeDiagramComponent] })
    const fixture = TestBed.createComponent(TriadShapeDiagramComponent)
    fixture.componentRef.setInput('shape', SHAPE)
    fixture.componentRef.setInput('size', 'small')
    fixture.detectChanges()

    const texts = fixture.nativeElement.querySelectorAll('text')
    expect(texts.length).toBe(0)
    expect(fixture.nativeElement.querySelector('svg').classList).toContain(
      'triad-shape-diagram--small',
    )
  })

  it('normal variant includes offset-row labels and in-circle numbers', () => {
    const { fixture } = setup()
    const texts = fixture.nativeElement.querySelectorAll('text')
    // 5 row labels (+0..+4) + 3 in-circle numbers
    expect(texts.length).toBe(8)
  })

  it('updates when the shape input changes', () => {
    const { comp, fixture } = setup()
    expect(comp.strings).toEqual([4, 3, 2])

    fixture.componentRef.setInput('shape', { ...SHAPE, stringSet: '3-2-1' })
    fixture.detectChanges()

    expect(comp.strings).toEqual([3, 2, 1])
  })
})
