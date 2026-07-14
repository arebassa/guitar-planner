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

  it('bounds the neck (fret lines and nut) to the outermost drawn strings, not the SVG canvas', () => {
    const twoStrings = create(0, 5, [1, 2])
    const halfStroke = twoStrings.stringStrokeWidth / 2
    expect(twoStrings.neckTopY()).toBe(Math.floor(twoStrings.stringY(1) - halfStroke))
    expect(twoStrings.neckBottomY()).toBe(Math.ceil(twoStrings.stringY(2) + halfStroke))
    // Regression: the canvas reserves extra bottom margin for fret-number
    // labels, so this must not equal the old svgHeight()-derived extent.
    expect(twoStrings.neckBottomY()).not.toBe(twoStrings.svgHeight() - twoStrings.padV())

    const sixStrings = create(0, 5, [1, 2, 3, 4, 5, 6])
    expect(sixStrings.neckTopY()).toBe(Math.floor(sixStrings.stringY(1) - halfStroke))
    expect(sixStrings.neckBottomY()).toBe(Math.ceil(sixStrings.stringY(6) + halfStroke))
  })

  it('rounds the neck bounds to whole pixels to avoid antialiasing seams between independently-rendered shapes', () => {
    const comp = create(0, 5, [1, 2])
    expect(Number.isInteger(comp.neckTopY())).toBe(true)
    expect(Number.isInteger(comp.neckBottomY())).toBe(true)
  })

  it("fully covers the outermost strings' own rendered stroke thickness — no sliver poking past the nut", () => {
    const comp = create(0, 5, [1, 2])
    // The string's stroke is centred on stringY(), extending half its width in
    // each direction. The nut must reach at least that far, or a sliver of the
    // string's stroke would render outside the nut's edge.
    expect(comp.neckTopY()).toBeLessThanOrEqual(comp.stringY(1) - comp.stringStrokeWidth / 2)
    expect(comp.neckBottomY()).toBeGreaterThanOrEqual(comp.stringY(2) + comp.stringStrokeWidth / 2)
  })

  it('renders filled markers by default, and hollow ones when filled is false', () => {
    const comp = create(0, 5)
    expect(comp.isFilled({ string: 1, fret: 3 })).toBe(true)
    expect(comp.isFilled({ string: 1, fret: 3, filled: false })).toBe(false)
  })

  it('anchors single-dot fret markers to the physical strings 3-4 midpoint, not whatever strings are shown', () => {
    // Asymmetric subset (missing 5, 6): extremes (1, 4) midpoint diverges from
    // the fixed physical pair (3, 4) midpoint, so this actually distinguishes
    // "midpoint of whatever's shown" from "midpoint of the real 3-4 strings".
    const comp = create(0, 5, [1, 2, 3, 4])
    const extremesMidpoint = (comp.stringY(1) + comp.stringY(4)) / 2
    expect(comp.pairMidY(3, 4)).toBe((comp.stringY(3) + comp.stringY(4)) / 2)
    expect(comp.pairMidY(3, 4)).not.toBe(extremesMidpoint)
  })

  it('omits the single-dot fret marker entirely when string 4 is not configured, even if string 3 is shown', () => {
    // Matches the reported bug: a drill on strings [1, 2, 3] ("cuerdas agudas")
    // has no string 4, so no single-dot fret marker should be drawn at all —
    // not repositioned against strings 1-3.
    const comp = create(0, 5, [1, 2, 3])
    expect(comp.hasStringPair(3, 4)).toBe(false)
  })

  it('splits the fret-12 double dot between strings 5-4 and 3-2 using real string positions', () => {
    const comp = create(0, 5)
    expect(comp.pairMidY(5, 4)).toBe((comp.stringY(5) + comp.stringY(4)) / 2)
    expect(comp.pairMidY(3, 2)).toBe((comp.stringY(3) + comp.stringY(2)) / 2)
  })

  it('omits a double-dot pair when one of its strings is not configured', () => {
    const comp = create(0, 5, [1, 2, 3])
    expect(comp.hasStringPair(3, 2)).toBe(true)
    expect(comp.hasStringPair(5, 4)).toBe(false)
  })

  it('scales the fret marker radius with size', () => {
    const sm = TestBed.createComponent(FretboardSvgComponent)
    sm.componentRef.setInput('fretFrom', 0)
    sm.componentRef.setInput('fretTo', 5)
    sm.componentRef.setInput('strings', [1, 2, 3, 4, 5, 6])
    sm.componentRef.setInput('size', 'sm')
    sm.detectChanges()

    const lg = TestBed.createComponent(FretboardSvgComponent)
    lg.componentRef.setInput('fretFrom', 0)
    lg.componentRef.setInput('fretTo', 5)
    lg.componentRef.setInput('strings', [1, 2, 3, 4, 5, 6])
    lg.componentRef.setInput('size', 'lg')
    lg.detectChanges()

    expect(sm.componentInstance.fretMarkerRadius()).toBeLessThan(
      lg.componentInstance.fretMarkerRadius(),
    )
  })

  it('paints fret lines (and the nut) before string lines, so strings render as unbroken lines on top', () => {
    create(0, 5, [1, 2])
    const lines = Array.from(fixture.nativeElement.querySelectorAll('line')) as SVGLineElement[]
    const fretLineIndices = lines
      .map((l, i) => (l.getAttribute('stroke') === 'var(--surface-border)' ? i : -1))
      .filter((i) => i >= 0)
    const stringLineIndices = lines
      .map((l, i) => (l.getAttribute('stroke') === 'var(--text-color-secondary)' ? i : -1))
      .filter((i) => i >= 0)
    expect(fretLineIndices.length).toBeGreaterThan(0)
    expect(stringLineIndices.length).toBeGreaterThan(0)
    expect(Math.max(...fretLineIndices)).toBeLessThan(Math.min(...stringLineIndices))
  })
})

describe('FretboardSvgComponent — Maximized Fretboard Sizing (issue #375)', () => {
  class MockResizeObserver {
    static instances: MockResizeObserver[] = []
    constructor(private readonly cb: ResizeObserverCallback) {
      MockResizeObserver.instances.push(this)
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    trigger(width: number): void {
      this.cb(
        [{ contentRect: { width } } as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      )
    }
  }

  let originalResizeObserver: typeof ResizeObserver
  let wrapper: HTMLDivElement

  beforeEach(() => {
    originalResizeObserver = globalThis.ResizeObserver
    MockResizeObserver.instances = []
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver
    wrapper = document.createElement('div')
    document.body.appendChild(wrapper)
  })

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver
    wrapper.remove()
  })

  function createMaximized(
    fretFrom: number,
    fretTo: number,
    maximized: boolean,
  ): { comp: FretboardSvgComponent; observer: MockResizeObserver } {
    const fixture = TestBed.createComponent(FretboardSvgComponent)
    wrapper.appendChild(fixture.nativeElement)
    fixture.componentRef.setInput('fretFrom', fretFrom)
    fixture.componentRef.setInput('fretTo', fretTo)
    fixture.componentRef.setInput('strings', [1, 2, 3, 4, 5, 6])
    fixture.componentRef.setInput('size', 'lg')
    fixture.componentRef.setInput('maximized', maximized)
    fixture.detectChanges()
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
    return { comp: fixture.componentInstance, observer }
  }

  it('never scales when not maximized, regardless of container width', () => {
    const { comp, observer } = createMaximized(0, 5, false)
    observer.trigger(5000)
    expect(comp.scale()).toBe(1)
  })

  it('scales up to fill 90% of the available container width when maximized', () => {
    const { comp, observer } = createMaximized(0, 5, true)
    const unscaledWidth = comp.svgWidth()
    const containerWidth = unscaledWidth * 2
    observer.trigger(containerWidth)
    expect(comp.scale()).toBeCloseTo((containerWidth * 0.9) / unscaledWidth, 5)
  })

  it('never shrinks below the normal preset when the container is narrower than it', () => {
    const { comp, observer } = createMaximized(0, 5, true)
    const unscaledWidth = comp.svgWidth()
    observer.trigger(unscaledWidth * 0.5)
    expect(comp.scale()).toBe(1)
  })

  it('caps the scale factor at 4x even on a very wide container', () => {
    const { comp, observer } = createMaximized(0, 5, true)
    const unscaledWidth = comp.svgWidth()
    observer.trigger(unscaledWidth * 100)
    expect(comp.scale()).toBe(4)
  })

  it('recalculates when the container is resized again while maximized', () => {
    const { comp, observer } = createMaximized(0, 5, true)
    const unscaledWidth = comp.svgWidth()
    observer.trigger(unscaledWidth * 2)
    const firstScale = comp.scale()
    observer.trigger(unscaledWidth * 3)
    expect(comp.scale()).toBeGreaterThan(firstScale)
  })

  it('scales every preset dimension (fret spacing, string spacing, dot radius) by the same factor', () => {
    const { comp, observer } = createMaximized(0, 5, true)
    const baseFretSpacing = comp.basePreset().fretSpacing
    const baseDotRadius = comp.basePreset().dotRadius
    observer.trigger(comp.svgWidth() * 2)
    const scale = comp.scale()
    expect(comp.fretSpacing()).toBeCloseTo(baseFretSpacing * scale, 5)
    expect(comp.dotRadius()).toBeCloseTo(baseDotRadius * scale, 5)
  })

  it('scales the vertical margin (padV) together with dotRadius, so an outermost-string marker never pokes past the canvas edge', () => {
    // Regression: padV used to be a fixed 20px regardless of scale, so a
    // marker on the top/bottom string — centred exactly padV from the SVG's
    // own edge — got visibly clipped once dotRadius grew past it.
    const { comp, observer } = createMaximized(0, 5, true)
    const basePadV = comp.basePreset().padV
    observer.trigger(comp.svgWidth() * 3)
    const scale = comp.scale()
    expect(scale).toBeGreaterThan(1)
    expect(comp.padV()).toBeCloseTo(basePadV * scale, 5)

    const topStringY = comp.stringY(comp.sortedStrings()[0])
    expect(topStringY - comp.dotRadius()).toBeGreaterThanOrEqual(0)

    const bottomStringY = comp.stringY(comp.sortedStrings()[comp.sortedStrings().length - 1])
    expect(bottomStringY + comp.dotRadius()).toBeLessThanOrEqual(comp.svgHeight())
  })

  it('returns to the normal preset the instant maximized goes back to false', () => {
    const fixture = TestBed.createComponent(FretboardSvgComponent)
    wrapper.appendChild(fixture.nativeElement)
    fixture.componentRef.setInput('fretFrom', 0)
    fixture.componentRef.setInput('fretTo', 5)
    fixture.componentRef.setInput('strings', [1, 2, 3, 4, 5, 6])
    fixture.componentRef.setInput('size', 'lg')
    fixture.componentRef.setInput('maximized', true)
    fixture.detectChanges()
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
    const unscaledWidth = fixture.componentInstance.svgWidth()
    observer.trigger(unscaledWidth * 2)
    expect(fixture.componentInstance.scale()).toBeGreaterThan(1)

    fixture.componentRef.setInput('maximized', false)
    fixture.detectChanges()
    expect(fixture.componentInstance.scale()).toBe(1)
  })
})
