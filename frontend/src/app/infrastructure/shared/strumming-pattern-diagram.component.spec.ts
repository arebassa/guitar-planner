import { TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { StrummingPatternDiagramComponent } from './strumming-pattern-diagram.component'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PATTERN: StrummingPattern = {
  id: 'sp-1',
  name: 'Basic down-up',
  timeSignature: '4/4',
  subdivision: 'eighth',
  bars: 1,
  generationMode: 'fixed',
  pattern: [],
  randomConstraints: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
}

describe('StrummingPatternDiagramComponent — Maximized Execution Mode scaling (issue #377)', () => {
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
    TestBed.configureTestingModule({
      imports: [StrummingPatternDiagramComponent],
      providers: [provideTranslateService({ lang: 'es' })],
    })
  })

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver
    wrapper.remove()
  })

  function create(maximized: boolean) {
    const fixture = TestBed.createComponent(StrummingPatternDiagramComponent)
    wrapper.appendChild(fixture.nativeElement)
    fixture.componentRef.setInput('pattern', PATTERN)
    fixture.componentRef.setInput('maximized', maximized)
    fixture.detectChanges()
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
    return { comp: fixture.componentInstance, observer }
  }

  it('never scales when not maximized, regardless of container width', () => {
    const { comp, observer } = create(false)
    observer.trigger(4000)
    expect(comp.scale()).toBe(1)
  })

  it('scales proportionally to the container width past the normal 960px shell width', () => {
    const { comp, observer } = create(true)
    observer.trigger(1920)
    expect(comp.scale()).toBeCloseTo(1920 / 960, 5)
  })

  it('never shrinks below 1x when the container is narrower than the normal shell width', () => {
    const { comp, observer } = create(true)
    observer.trigger(480)
    expect(comp.scale()).toBe(1)
  })

  it('caps the scale factor at 4x even on a very wide container', () => {
    const { comp, observer } = create(true)
    observer.trigger(960 * 100)
    expect(comp.scale()).toBe(4)
  })

  it('scales cell min-height, gap, and font sizes together by the same factor', () => {
    const { comp, observer } = create(true)
    observer.trigger(1920)
    const scale = comp.scale()
    expect(comp.gridCellMinHeight()).toBeCloseTo(56 * scale, 5)
    expect(comp.gridGap()).toBeCloseTo(4 * scale, 5)
    expect(comp.beatLabelFontSize()).toBeCloseTo(10 * scale, 5)
    expect(comp.strokeIconFontSize()).toBeCloseTo(18 * scale, 5)
  })

  it('returns to the normal size the instant maximized goes back to false', () => {
    const fixture = TestBed.createComponent(StrummingPatternDiagramComponent)
    wrapper.appendChild(fixture.nativeElement)
    fixture.componentRef.setInput('pattern', PATTERN)
    fixture.componentRef.setInput('maximized', true)
    fixture.detectChanges()
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
    observer.trigger(1920)
    expect(fixture.componentInstance.scale()).toBeGreaterThan(1)

    fixture.componentRef.setInput('maximized', false)
    fixture.detectChanges()
    expect(fixture.componentInstance.scale()).toBe(1)
  })
})
