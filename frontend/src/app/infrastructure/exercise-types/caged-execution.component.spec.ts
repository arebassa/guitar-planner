import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { CagedExecutionComponent } from './caged-execution.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { Chord } from '../../domain/chord'
import type { ChordFingering, ChordFingeringData } from '../../domain/chord-fingering'

const CHORD: Chord = {
  id: 'chord-1',
  name: 'Am',
  root: 'A',
  quality: 'm',
  difficulty: 2,
  tags: [],
  fingeringsCount: 0,
  cagedShapesCovered: [],
}

const FINGERING_DATA: ChordFingeringData = {
  version: 1,
  startFret: 0,
  strings: [
    { type: 'open' },
    { type: 'open' },
    { type: 'open' },
    { type: 'open' },
    { type: 'open' },
    { type: 'muted' },
  ],
  barre: null,
}

function fingering(id: string, cagedShape: ChordFingering['cagedShape']): ChordFingering {
  return {
    id,
    chordId: 'chord-1',
    label: id,
    fingeringData: FINGERING_DATA,
    cagedShape,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const ALL_FINGERINGS: ChordFingering[] = [
  fingering('f-c', 'C'),
  fingering('f-a', 'A'),
  fingering('f-g', 'G'),
  fingering('f-e', 'E'),
  fingering('f-d', 'D'),
]

const BASE_PAYLOAD = {
  version: 1,
  chordId: 'chord-1',
  selectedShapes: ['C', 'A'],
  sequenceType: 'fixed',
  advanceMode: 'bpm',
  beatsPerShape: 4,
}

describe('CagedExecutionComponent', () => {
  let fixture: ComponentFixture<CagedExecutionComponent>
  let chordSvc: { getById: Mock<() => Promise<Chord>> }
  let fingeringSvc: { getAll: Mock<() => Promise<ChordFingering[]>> }

  // jsdom doesn't implement scrollIntoView — advanceShape() calls it (inside
  // a setTimeout) purely as a real-browser convenience, not behavior under test.
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  function create(payload: Record<string, unknown>) {
    chordSvc = { getById: vi.fn<() => Promise<Chord>>().mockResolvedValue(CHORD) }
    fingeringSvc = {
      getAll: vi.fn<() => Promise<ChordFingering[]>>().mockResolvedValue(ALL_FINGERINGS),
    }
    TestBed.configureTestingModule({
      imports: [CagedExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ChordService, useValue: chordSvc },
        { provide: ChordFingeringService, useValue: fingeringSvc },
      ],
    })
    fixture = TestBed.createComponent(CagedExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('loads the Chord and its tagged fingerings, building a fixed CAGED-order sequence', async () => {
    create(BASE_PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(chordSvc.getById).toHaveBeenCalledWith('chord-1')
    expect(fingeringSvc.getAll).toHaveBeenCalledWith('chord-1')
    expect(fixture.componentInstance.chord()).toEqual(CHORD)
    // CAGED_SHAPE_LETTERS order is C, A, G, E, D — filtered to selectedShapes ['C', 'A'].
    expect(fixture.componentInstance.sequence()).toEqual(['C', 'A'])
    expect(fixture.componentInstance.loadError()).toBe(false)
  })

  it('sets loadError when the payload has no chordId', async () => {
    create({ ...BASE_PAYLOAD, chordId: undefined })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(chordSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.loadError()).toBe(true)
  })

  it('respects a custom order, filtered to still-tagged shapes', async () => {
    create({
      ...BASE_PAYLOAD,
      selectedShapes: ['C', 'A', 'G'],
      sequenceType: 'custom',
      customOrder: ['G', 'C', 'A'],
    })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.sequence()).toEqual(['G', 'C', 'A'])
  })

  it('silently skips a selected shape that has since lost its CAGED tag', async () => {
    fingeringSvc = {
      // Only 'C' remains tagged — 'A' lost its tag since the exercise was created.
      getAll: vi.fn<() => Promise<ChordFingering[]>>().mockResolvedValue([fingering('f-c', 'C')]),
    }
    TestBed.configureTestingModule({
      imports: [CagedExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ChordService, useValue: { getById: vi.fn().mockResolvedValue(CHORD) } },
        { provide: ChordFingeringService, useValue: fingeringSvc },
      ],
    })
    fixture = TestBed.createComponent(CagedExecutionComponent)
    fixture.componentRef.setInput('payload', BASE_PAYLOAD)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.sequence()).toEqual(['C'])
    expect(fixture.componentInstance.loadError()).toBe(false)
  })

  it('sets loadError when every selected shape has lost its CAGED tag', async () => {
    fingeringSvc = { getAll: vi.fn<() => Promise<ChordFingering[]>>().mockResolvedValue([]) }
    TestBed.configureTestingModule({
      imports: [CagedExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ChordService, useValue: { getById: vi.fn().mockResolvedValue(CHORD) } },
        { provide: ChordFingeringService, useValue: fingeringSvc },
      ],
    })
    fixture = TestBed.createComponent(CagedExecutionComponent)
    fixture.componentRef.setInput('payload', BASE_PAYLOAD)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.loadError()).toBe(true)
  })

  it('reveals the hint permanently — advancing to another shape does not hide it again', async () => {
    create(BASE_PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.hintRevealed()).toBe(false)
    fixture.componentInstance.revealHint()
    expect(fixture.componentInstance.hintRevealed()).toBe(true)

    fixture.componentInstance.advanceShape()
    expect(fixture.componentInstance.hintRevealed()).toBe(true)

    // Wrapping back to the start of a new lap must not reset it either.
    fixture.componentInstance.advanceShape()
    expect(fixture.componentInstance.cursorIndex()).toBe(0)
    expect(fixture.componentInstance.hintRevealed()).toBe(true)
  })

  it('advanceShape cycles through the sequence and wraps back to the start', async () => {
    create(BASE_PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.cursorIndex()).toBe(0)
    fixture.componentInstance.advanceShape()
    expect(fixture.componentInstance.cursorIndex()).toBe(1)
    fixture.componentInstance.advanceShape()
    expect(fixture.componentInstance.cursorIndex()).toBe(0)
  })

  it("reshuffles the sequence on each lap wrap when sequenceType is 'random'", async () => {
    create({ ...BASE_PAYLOAD, sequenceType: 'random', selectedShapes: ['C', 'A', 'G'] })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.sequence().sort()).toEqual(['A', 'C', 'G'])

    fixture.componentInstance.cursorIndex.set(2)
    fixture.componentInstance.advanceShape()

    // Still the same pool, possibly reordered — a fresh build was triggered.
    expect(fixture.componentInstance.sequence().sort()).toEqual(['A', 'C', 'G'])
    expect(fixture.componentInstance.cursorIndex()).toBe(0)
  })

  it('emits completed(null) when finishing', async () => {
    create(BASE_PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume via the shared BeatCursorService in bpm advance mode', async () => {
    create(BASE_PAYLOAD)
    await fixture.whenStable()
    fixture.detectChanges()
    fixture.componentInstance.start()

    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })

  it('renders only the "Pista" button in bpm advance mode', async () => {
    create({ ...BASE_PAYLOAD, advanceMode: 'bpm' })
    await fixture.whenStable()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelectorAll('p-button').length).toBe(1)
  })

  it('renders an extra "Siguiente" button in manual advance mode', async () => {
    create({ ...BASE_PAYLOAD, advanceMode: 'manual' })
    await fixture.whenStable()
    fixture.detectChanges()
    // "Pista" + "Siguiente".
    expect(fixture.nativeElement.querySelectorAll('p-button').length).toBe(2)
  })
})

describe('CagedExecutionComponent — Maximized Execution Mode scaling (issue #431)', () => {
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

  let fixture: ComponentFixture<CagedExecutionComponent>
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
    TestBed.configureTestingModule({
      imports: [CagedExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: ChordService, useValue: { getById: vi.fn().mockResolvedValue(CHORD) } },
        {
          provide: ChordFingeringService,
          useValue: { getAll: vi.fn().mockResolvedValue(ALL_FINGERINGS) },
        },
      ],
    })
    fixture = TestBed.createComponent(CagedExecutionComponent)
    fixture.componentRef.setInput('payload', BASE_PAYLOAD)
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

  it('scales the shape chips and the diagram wrapper together by the same factor', () => {
    const { comp, observer } = create(true)
    observer.trigger(1920)
    const scale = comp.maximizedScale()
    expect(comp.shapeChipMinWidth()).toBeCloseTo(56 * scale, 5)
    expect(comp.shapeChipPaddingV()).toBeCloseTo(8 * scale, 5)
    expect(comp.shapeChipPaddingH()).toBeCloseTo(12 * scale, 5)
    expect(comp.shapeChipFontSize()).toBeCloseTo(22.4 * scale, 5)
    expect(comp.diagramWrapperWidth()).toBeCloseTo(180 * scale, 5)
  })
})
