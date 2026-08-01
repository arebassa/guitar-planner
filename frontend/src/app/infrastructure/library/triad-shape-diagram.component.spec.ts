import { TestBed } from '@angular/core/testing'
import { TriadShapeDiagramComponent } from './triad-shape-diagram.component'
import { FretboardSvgComponent } from '../shared/fretboard-svg.component'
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

function setup(size?: 'small' | 'normal') {
  TestBed.configureTestingModule({ imports: [TriadShapeDiagramComponent] })
  const fixture = TestBed.createComponent(TriadShapeDiagramComponent)
  fixture.componentRef.setInput('shape', SHAPE)
  if (size) fixture.componentRef.setInput('size', size)
  fixture.detectChanges()
  return { comp: fixture.componentInstance, fixture }
}

function fretboardSvgDebugEl(fixture: ReturnType<typeof setup>['fixture']) {
  return fixture.debugElement.query((de) => de.componentInstance instanceof FretboardSvgComponent)
}

describe('TriadShapeDiagramComponent', () => {
  it('always passes all 6 strings to app-fretboard-svg, regardless of the shape’s own stringSet', () => {
    const { comp } = setup()
    expect(comp.allStrings).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('maps each shape.notes entry to a marker at (string, fretOffset), with no label at small size', () => {
    const { comp } = setup('small')
    expect(comp.markers()).toEqual(
      expect.arrayContaining([
        { string: 2, fret: 0, label: undefined },
        { string: 4, fret: 2, label: undefined },
        { string: 3, fret: 1, label: undefined },
      ]),
    )
    expect(comp.markers().length).toBe(3)
  })

  it('includes the offset as a label at normal size', () => {
    const { comp } = setup('normal')
    expect(comp.markers().find((m) => m.string === 4)?.label).toBe('2')
  })

  it('fretTo covers at least offset 4 even when every note is below it', () => {
    const { comp } = setup()
    expect(comp.fretTo()).toBe(4)
  })

  it('fretTo grows to cover a shape edited past offset 4', () => {
    const { comp, fixture } = setup()
    fixture.componentRef.setInput('shape', {
      ...SHAPE,
      notes: [
        { string: 2, fretOffset: 0 },
        { string: 4, fretOffset: 6 },
        { string: 3, fretOffset: 1 },
      ],
    })
    fixture.detectChanges()
    expect(comp.fretTo()).toBe(6)
  })

  it('renders app-fretboard-svg with fretFrom 0, no nut, and this component’s own markers/fretTo', () => {
    const { comp, fixture } = setup()
    const svg = fretboardSvgDebugEl(fixture).componentInstance as FretboardSvgComponent
    expect(svg.fretFrom()).toBe(0)
    expect(svg.fretTo()).toBe(comp.fretTo())
    expect(svg.showNut()).toBe(false)
    expect(svg.strings()).toEqual([1, 2, 3, 4, 5, 6])
    expect(svg.markers()).toEqual(comp.markers())
  })

  it('maps small size to the shared component’s sm preset with no string names', () => {
    const small = setup('small')
    const smallSvg = fretboardSvgDebugEl(small.fixture).componentInstance as FretboardSvgComponent
    expect(smallSvg.size()).toBe('sm')
    expect(smallSvg.showStringNames()).toBe(false)
  })

  it('maps normal size to the shared component’s md preset with string names shown', () => {
    const normal = setup('normal')
    const normalSvg = fretboardSvgDebugEl(normal.fixture).componentInstance as FretboardSvgComponent
    expect(normalSvg.size()).toBe('md')
    expect(normalSvg.showStringNames()).toBe(true)
  })

  it('updates when the shape input changes', () => {
    const { comp, fixture } = setup()
    expect(comp.markers().length).toBe(3)

    fixture.componentRef.setInput('shape', {
      ...SHAPE,
      stringSet: '3-2-1',
      notes: [
        { string: 3, fretOffset: 1 },
        { string: 2, fretOffset: 0 },
        { string: 1, fretOffset: 2 },
      ],
    })
    fixture.detectChanges()

    expect(
      comp
        .markers()
        .map((m) => m.string)
        .sort(),
    ).toEqual([1, 2, 3])
  })
})
