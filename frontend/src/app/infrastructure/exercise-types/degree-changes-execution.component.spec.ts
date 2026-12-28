import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { DegreeChangesExecutionComponent } from './degree-changes-execution.component'
import { BeatCursorService } from '../shared/beat-cursor.service'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { DegreesDrill } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'

const DRILL: DegreesDrill = {
  id: 'drill-1',
  name: 'Major degrees',
  scaleId: 'scale-1',
  selectedDegrees: [0, 1, 2],
  sequenceLength: 4,
  advanceMode: 'manual',
  beatsPerChord: 4,
  createdAt: '2026-07-05T00:00:00.000Z',
}

const BPM_DRILL: DegreesDrill = { ...DRILL, id: 'drill-2', advanceMode: 'bpm' }

const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'major',
  scaleType: {
    id: 'major',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('DegreeChangesExecutionComponent', () => {
  let fixture: ComponentFixture<DegreeChangesExecutionComponent>
  let drillSvc: { getById: Mock<() => Promise<DegreesDrill>> }

  function create(payload: Record<string, unknown>, drill: DegreesDrill = DRILL) {
    drillSvc = { getById: vi.fn<() => Promise<DegreesDrill>>().mockResolvedValue(drill) }
    const scaleSvc: { getById: Mock<() => Promise<Scale>> } = {
      getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE),
    }
    TestBed.configureTestingModule({
      imports: [DegreeChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: DegreesDrillService, useValue: drillSvc },
        { provide: ScaleService, useValue: scaleSvc },
      ],
    })
    fixture = TestBed.createComponent(DegreeChangesExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('self-loads its DegreesDrill from payload.degreesDrillId', async () => {
    create({ version: 1, degreesDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).toHaveBeenCalledWith('drill-1')
    expect(fixture.componentInstance.drill()).toEqual(DRILL)
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('sets drillError when the payload has no degreesDrillId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('emits completed(null) when finishing', async () => {
    create({ version: 1, degreesDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('keeps a start requested before the drill has loaded', async () => {
    create({ version: 1, degreesDrillId: 'drill-2' }, BPM_DRILL)
    const beat = vi.spyOn(fixture.debugElement.injector.get(BeatCursorService), 'start')

    fixture.componentInstance.start()
    expect(beat).not.toHaveBeenCalled()

    await fixture.whenStable()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(beat).toHaveBeenCalledTimes(1)
  })

  it('supports pause/resume via the shared BeatCursorService in bpm advance mode', async () => {
    create({ version: 1, degreesDrillId: 'drill-2' }, BPM_DRILL)
    await fixture.whenStable()
    // ngOnInit's async chain (loadScale -> startBpmTimer) isn't awaited by
    // Angular's own lifecycle invocation (it doesn't know ngOnInit returned a
    // promise) — whenStable() alone is unreliable here, so also flush a
    // macrotask tick to let it settle before asserting.
    await new Promise((resolve) => setTimeout(resolve, 0))
    fixture.detectChanges()
    fixture.componentInstance.start()

    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })
})

describe('DegreeChangesExecutionComponent — Maximized Execution Mode scaling (issue #377)', () => {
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

  let fixture: ComponentFixture<DegreeChangesExecutionComponent>
  let originalResizeObserver: typeof ResizeObserver

  beforeEach(() => {
    originalResizeObserver = globalThis.ResizeObserver
    MockResizeObserver.instances = []
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver
  })

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver
    fixture.componentInstance.ngOnDestroy()
  })

  function create(maximized: boolean) {
    const drillSvc: { getById: Mock<() => Promise<DegreesDrill>> } = {
      getById: vi.fn<() => Promise<DegreesDrill>>().mockResolvedValue(DRILL),
    }
    const scaleSvc: { getById: Mock<() => Promise<Scale>> } = {
      getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE),
    }
    TestBed.configureTestingModule({
      imports: [DegreeChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: DegreesDrillService, useValue: drillSvc },
        { provide: ScaleService, useValue: scaleSvc },
      ],
    })
    fixture = TestBed.createComponent(DegreeChangesExecutionComponent)
    fixture.componentRef.setInput('payload', { version: 1, degreesDrillId: 'drill-1' })
    fixture.componentRef.setInput('maximized', maximized)
    fixture.detectChanges()
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1]
    return { comp: fixture.componentInstance, observer }
  }

  it('never scales when not maximized, regardless of container width', () => {
    const { comp, observer } = create(false)
    observer.trigger(4000)
    expect(comp.maximizedScale()).toBe(1)
  })

  it('scales proportionally to the container width past the normal 960px shell width', () => {
    const { comp, observer } = create(true)
    observer.trigger(1920)
    expect(comp.maximizedScale()).toBeCloseTo(1920 / 960, 5)
  })

  it('caps the scale factor at 4x even on a very wide container', () => {
    const { comp, observer } = create(true)
    observer.trigger(960 * 100)
    expect(comp.maximizedScale()).toBe(4)
  })

  it('scales chord-slot min-width, padding, and font sizes together by the same factor', () => {
    const { comp, observer } = create(true)
    observer.trigger(1920)
    const scale = comp.maximizedScale()
    expect(comp.chordSlotMinWidth()).toBeCloseTo(56 * scale, 5)
    expect(comp.chordSlotPaddingV()).toBeCloseTo(8 * scale, 5)
    expect(comp.chordSlotPaddingH()).toBeCloseTo(12 * scale, 5)
    expect(comp.chordSlotRomanFontSize()).toBeCloseTo(22.4 * scale, 5)
    expect(comp.chordSlotNameFontSize()).toBeCloseTo(13 * scale, 5)
  })
})
