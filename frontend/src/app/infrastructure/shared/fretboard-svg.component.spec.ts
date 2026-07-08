import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FretboardSvgComponent } from './fretboard-svg.component'

describe('FretboardSvgComponent', () => {
  let fixture: ComponentFixture<FretboardSvgComponent>

  function create(fretFrom: number, fretTo: number, strings: number[] = [1, 2, 3, 4, 5, 6]) {
    fixture = TestBed.createComponent(FretboardSvgComponent)
    fixture.componentRef.setInput('fretFrom', fretFrom)
    fixture.componentRef.setInput('fretTo', fretTo)
    fixture.componentRef.setInput('strings', strings)
    fixture.detectChanges()
    return fixture.componentInstance
  }

  // ADR-0041: an open string is not a fret, so fretFrom === 0 never produces a
  // "fret 0" column in the grid — the grid always starts at fret 1.
  it('does not reserve a fret-0 column: the grid starts at fret 1 when fretFrom is 0', () => {
    const comp = create(0, 5)
    expect(comp.visibleFretFrom()).toBe(1)
    expect(comp.hasOpenGutter()).toBe(true)
  })

  it('leaves the grid untouched when fretFrom is not 0', () => {
    const comp = create(5, 9)
    expect(comp.visibleFretFrom()).toBe(5)
    expect(comp.hasOpenGutter()).toBe(false)
  })

  it('positions an open-string marker (fret 0) in the gutter, left of the nut — never inside the grid', () => {
    const comp = create(0, 5)
    const gutterX = comp.markerX({ string: 1, fret: 0 })
    const nutX = comp.fretX(0)
    expect(gutterX).toBeLessThan(nutX)
  })

  it('centres a fretted marker inside its grid cell', () => {
    const comp = create(0, 5)
    const cellX = comp.markerX({ string: 1, fret: 3 })
    expect(cellX).toBe(comp.fretMidX(3 - comp.visibleFretFrom()))
  })

  it('draws the nut when the grid starts at fret 1, regardless of whether fretFrom was 0 or 1', () => {
    expect(create(0, 5).isNutLine(0)).toBe(true)
    expect(create(1, 5).isNutLine(0)).toBe(true)
    expect(create(5, 9).isNutLine(0)).toBe(false)
  })

  it('never renders a fret-0 label: fret numbers start at visibleFretFrom', () => {
    const comp = create(0, 5)
    expect(comp.fretIndices().map((i) => comp.visibleFretFrom() + i)).not.toContain(0)
    expect(comp.fretIndices().map((i) => comp.visibleFretFrom() + i)[0]).toBe(1)
  })

  it('renders filled markers by default, and hollow ones when filled is false', () => {
    const comp = create(0, 5)
    expect(comp.isFilled({ string: 1, fret: 3 })).toBe(true)
    expect(comp.isFilled({ string: 1, fret: 3, filled: false })).toBe(false)
  })
})
