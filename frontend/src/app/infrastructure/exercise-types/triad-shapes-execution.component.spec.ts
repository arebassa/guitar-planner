import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { TranslateService, provideTranslateService } from '@ngx-translate/core'
import { TriadShapesExecutionComponent } from './triad-shapes-execution.component'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import { TriadShapeService } from '../../application/triad-shape.service'
import { FretboardSvgComponent } from '../shared/fretboard-svg.component'
import { resolveAbsolutePositions } from '../../domain/triad-shape-resolution'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'
import type { TriadShape } from '../../domain/triad-shape'

// major / 4-3-2 / root canonical notes (computeCanonicalTriadShapeNotes on the backend).
const SHAPE_MAJOR_432_ROOT: TriadShape = {
  id: 'shape-major',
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

const SHAPE_MINOR_432_ROOT: TriadShape = {
  ...SHAPE_MAJOR_432_ROOT,
  id: 'shape-minor',
  quality: 'minor',
}

const DRILL: TriadShapeDrill = {
  id: 'drill-1',
  name: 'Test drill',
  roots: ['C', 'D'],
  qualities: ['major', 'minor'],
  stringSets: ['4-3-2'],
  inversions: ['root'],
  fretFrom: 0,
  fretTo: 22,
  sequenceLength: 8,
  timer: { mode: 'free' },
  beatsPerShape: 4,
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
}

// Only root 'G' resolves inside this narrow [0,6] window for major/4-3-2/root
// (C resolves to frets [10,9,8], G resolves to [5,4,3]) — used to verify the
// fret-range exclusion the pool draw must respect.
const NARROW_DRILL: TriadShapeDrill = {
  ...DRILL,
  roots: ['C', 'G'],
  qualities: ['major'],
  fretFrom: 0,
  fretTo: 6,
}

const I18N: Record<string, string> = {
  'library.triad_shape.quality.major': 'Mayor',
  'library.triad_shape.quality.minor': 'Menor',
  'library.triad_shape.string_set.4-3-2': 'Cuerdas 4-3-2',
  'library.triad_shape.inversion.root': 'Raíz',
}

/** Timers still alive once Angular's own pending re-render has run. */
function liveTimers(): number {
  vi.advanceTimersByTime(50)
  return vi.getTimerCount()
}

describe('TriadShapesExecutionComponent', () => {
  let fixture: ComponentFixture<TriadShapesExecutionComponent>
  let drillSvc: { getById: Mock<() => Promise<TriadShapeDrill>> }
  let shapeSvc: { getAll: Mock<() => Promise<TriadShape[]>> }

  function create(
    payload: Record<string, unknown>,
    drill: TriadShapeDrill = DRILL,
    shapes: TriadShape[] = [SHAPE_MAJOR_432_ROOT, SHAPE_MINOR_432_ROOT],
  ) {
    drillSvc = { getById: vi.fn<() => Promise<TriadShapeDrill>>().mockResolvedValue(drill) }
    shapeSvc = { getAll: vi.fn<() => Promise<TriadShape[]>>().mockResolvedValue(shapes) }
    TestBed.configureTestingModule({
      imports: [TriadShapesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: TriadShapeDrillService, useValue: drillSvc },
        { provide: TriadShapeService, useValue: shapeSvc },
      ],
    })
    fixture = TestBed.createComponent(TriadShapesExecutionComponent)
    vi.spyOn(TestBed.inject(TranslateService), 'instant').mockImplementation(
      (k: string) => I18N[k] ?? k,
    )
    fixture.componentRef.setInput('payload', payload)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('runs from the settings frozen in the Practice, not from the library', async () => {
    const config = { ...DRILL, name: 'Frozen', fretTo: 3 }
    create({ version: 1, triadShapeDrillId: 'drill-1', config })
    await fixture.whenStable()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drill()).toEqual(config)
  })

  it('self-loads its TriadShapeDrill and TriadShapes from payload.triadShapeDrillId', async () => {
    create({ version: 1, triadShapeDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).toHaveBeenCalledWith('drill-1')
    expect(shapeSvc.getAll).toHaveBeenCalled()
    expect(fixture.componentInstance.drill()).toEqual(DRILL)
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('sets drillError when the payload has no triadShapeDrillId', async () => {
    create({ version: 1 })
    await fixture.whenStable()
    fixture.detectChanges()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  it('emits completed(null) when finishing', async () => {
    create({ version: 1, triadShapeDrillId: 'drill-1' })
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume via CountdownTimerService in countdown timer mode', async () => {
    const countdownDrill: TriadShapeDrill = { ...DRILL, timer: { mode: 'countdown', seconds: 10 } }
    create({ version: 1, triadShapeDrillId: 'drill-1' }, countdownDrill)
    await fixture.whenStable()
    fixture.detectChanges()

    fixture.componentInstance.start()
    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })

  describe('sequence generation (issue #518)', () => {
    it('start() draws a sequence of exactly drill.sequenceLength items from the drill’s own roots/qualities/stringSets/inversions', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' })
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence).toHaveLength(DRILL.sequenceLength)
      for (const draw of sequence) {
        expect(DRILL.roots).toContain(draw.root)
        expect(DRILL.qualities).toContain(draw.quality)
        expect(DRILL.stringSets).toContain(draw.stringSet)
        expect(DRILL.inversions).toContain(draw.inversion)
      }
    })

    it('excludes a root whose resolved fret positions fall outside fretFrom–fretTo', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence.length).toBeGreaterThan(0)
      expect(sequence.every((d) => d.root === 'G')).toBe(true)
    })

    it('start() called before the drill/shapes fetch resolves still populates the sequence once data arrives (Quick Practice auto-start race, issue: blank execution screen)', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' })
      // No `await fixture.whenStable()` here — Quick Practice's auto-start
      // (practice-execution-page.component.ts) calls start() synchronously
      // right after the dynamic component is created, in the same tick,
      // before ngOnInit's async drill/shapes fetch has any chance to resolve.
      fixture.componentInstance.start()

      await fixture.whenStable()
      fixture.detectChanges()

      expect(fixture.componentInstance.drill()).toEqual(DRILL)
      expect(fixture.componentInstance.sequence()).toHaveLength(DRILL.sequenceLength)
      expect(fixture.componentInstance.current()).not.toBeNull()
    })

    it('advance() moves the cursor to the next item without regenerating the sequence', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' })
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const originalSequence = fixture.componentInstance.sequence()
      fixture.componentInstance.cursorIndex.set(originalSequence.length - 2)

      fixture.componentInstance.advance()

      expect(fixture.componentInstance.cursorIndex()).toBe(originalSequence.length - 1)
      expect(fixture.componentInstance.sequence()).toBe(originalSequence)
    })

    it('advance() past the last item draws a fresh sequence and resets the cursor (loop, issue #518)', async () => {
      const shortDrill: TriadShapeDrill = { ...DRILL, sequenceLength: 3 }
      create({ version: 1, triadShapeDrillId: 'drill-1' }, shortDrill)
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const firstLap = fixture.componentInstance.sequence()
      fixture.componentInstance.cursorIndex.set(firstLap.length - 1)

      fixture.componentInstance.advance()

      expect(fixture.componentInstance.cursorIndex()).toBe(0)
      const secondLap = fixture.componentInstance.sequence()
      expect(secondLap).toHaveLength(shortDrill.sequenceLength)
      expect(secondLap).not.toBe(firstLap)
      expect(fixture.componentInstance.current()).not.toBeNull()
    })
  })

  describe('currentLabel / currentSubtitle', () => {
    it('formats the root + translated quality, and translated stringSet · inversion', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.currentLabel()).toBe('G Mayor')
      expect(fixture.componentInstance.currentSubtitle()).toBe('Cuerdas 4-3-2 · Raíz')
    })
  })

  describe('fretboard diagram (issue #520)', () => {
    it('always shows all 6 strings and the drill’s own fretFrom–fretTo, not a per-chord cropped window', async () => {
      // NARROW_DRILL's own fretFrom/fretTo (0–6) is much wider than the
      // resolved chord's actual frets (G major/4-3-2/root resolves to
      // frets [5,4,3]) — proves the diagram reflects the drill's config,
      // not a window cropped tightly around the current chord's positions.
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      fixture.detectChanges()

      const diagram = fixture.debugElement.query(By.directive(FretboardSvgComponent))
      const instance = diagram.componentInstance as FretboardSvgComponent
      expect(instance.strings()).toEqual([1, 2, 3, 4, 5, 6])
      expect(instance.fretFrom()).toBe(NARROW_DRILL.fretFrom)
      expect(instance.fretTo()).toBe(NARROW_DRILL.fretTo)
    })
  })

  describe('labelMode (issue #521)', () => {
    // G major/4-3-2/root resolves to string4/fret5=G, string3/fret4=B,
    // string2/fret3=D — root, major third, perfect fifth.
    it('defaults to note labels', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.labelMode()).toBe('note')
      const labels = fixture.componentInstance.markers().map((m) => m.label)
      expect(labels.sort()).toEqual(['B', 'D', 'G'])
    })

    it('honors payload.labelMode as the starting default', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1', labelMode: 'interval' }, NARROW_DRILL, [
        SHAPE_MAJOR_432_ROOT,
      ])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.labelMode()).toBe('interval')
      const labels = fixture.componentInstance.markers().map((m) => m.label)
      expect(labels.sort()).toEqual(['1', '3', '5'])
    })

    it('toggling live switches every marker label without re-fetching drill/shape data', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)

      fixture.componentInstance.labelMode.set('interval')
      const labels = fixture.componentInstance.markers().map((m) => m.label)

      expect(labels.sort()).toEqual(['1', '3', '5'])
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })

  describe('viewScope (issue #522)', () => {
    it('defaults to current scope, showing only the active chord’s markers', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.viewScope()).toBe('current')
      const markers = fixture.componentInstance.markers()
      expect(markers).toHaveLength(3)
      expect(markers.every((m) => m.filled !== false)).toBe(true)
    })

    it('honors payload.viewScope as the starting default', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1', viewScope: 'sequence' }, NARROW_DRILL, [
        SHAPE_MAJOR_432_ROOT,
      ])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.viewScope()).toBe('sequence')
    })

    it('sequence scope overlays every chord in the sequence — the active one filled with a label, every other one hollow/muted', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, DRILL, [
        SHAPE_MAJOR_432_ROOT,
        SHAPE_MINOR_432_ROOT,
      ])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      fixture.componentInstance.viewScope.set('sequence')
      fixture.componentInstance.sequence.set([
        { root: 'C', quality: 'major', stringSet: '4-3-2', inversion: 'root' },
        { root: 'D', quality: 'minor', stringSet: '4-3-2', inversion: 'root' },
      ])
      fixture.componentInstance.cursorIndex.set(0)

      const positionsCurrent = resolveAbsolutePositions(SHAPE_MAJOR_432_ROOT, 'C')
      const positionsPending = resolveAbsolutePositions(SHAPE_MINOR_432_ROOT, 'D')
      const markers = fixture.componentInstance.markers()

      for (const p of positionsCurrent) {
        const m = markers.find((mm) => mm.string === p.string && mm.fret === p.fret)
        expect(m).toBeDefined()
        expect(m!.filled).not.toBe(false)
        expect(m!.label).toBeTruthy()
      }
      for (const p of positionsPending) {
        // The active chord always wins on a shared string+fret — skip any
        // position the current chord also occupies.
        if (positionsCurrent.some((pc) => pc.string === p.string && pc.fret === p.fret)) continue
        const m = markers.find((mm) => mm.string === p.string && mm.fret === p.fret)
        expect(m).toBeDefined()
        expect(m!.filled).toBe(false)
      }
    })

    it('toggling live switches scope without re-fetching drill/shape data', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, NARROW_DRILL, [SHAPE_MAJOR_432_ROOT])
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)

      fixture.componentInstance.viewScope.set('sequence')

      expect(fixture.componentInstance.viewScope()).toBe('sequence')
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })

  describe('metronome timer mode (issue #523)', () => {
    const METRONOME_DRILL: TriadShapeDrill = {
      ...DRILL,
      timer: { mode: 'metronome' },
      beatsPerShape: 1,
    }

    it('supports pause/resume via BeatCursorService', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, METRONOME_DRILL)
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(fixture.componentInstance.isPaused()).toBe(false)

      fixture.componentInstance.pause()
      expect(fixture.componentInstance.isPaused()).toBe(true)

      fixture.componentInstance.resume()
      expect(fixture.componentInstance.isPaused()).toBe(false)
    })

    it('advances automatically every beatsPerShape beats at the Exercise’s own bpm, without any manual click', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, METRONOME_DRILL)
      await fixture.whenStable()
      fixture.detectChanges()

      vi.useFakeTimers()
      try {
        fixture.componentInstance.bpm = 60 // 1000ms/beat, 1 beat/shape => advance every 1000ms
        fixture.componentInstance.start()
        const firstSequence = fixture.componentInstance.sequence()
        expect(fixture.componentInstance.cursorIndex()).toBe(0)

        vi.advanceTimersByTime(1000)
        expect(fixture.componentInstance.cursorIndex()).toBe(1)
        expect(fixture.componentInstance.sequence()).toBe(firstSequence)

        vi.advanceTimersByTime(1000)
        expect(fixture.componentInstance.cursorIndex()).toBe(2)
      } finally {
        vi.useRealTimers()
      }
    })

    it('falls back to 60bpm when the Exercise has no bpm set', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, METRONOME_DRILL)
      await fixture.whenStable()
      fixture.detectChanges()

      vi.useFakeTimers()
      try {
        fixture.componentInstance.bpm = null
        fixture.componentInstance.start()

        vi.advanceTimersByTime(999)
        expect(fixture.componentInstance.cursorIndex()).toBe(0)
        vi.advanceTimersByTime(1)
        expect(fixture.componentInstance.cursorIndex()).toBe(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('free/countdown modes never start the beat cursor — pause/resume stay routed to CountdownTimerService', async () => {
      create({ version: 1, triadShapeDrillId: 'drill-1' }, DRILL)
      await fixture.whenStable()
      fixture.detectChanges()

      fixture.componentInstance.start()
      // DRILL is 'free' mode: isPaused() must read CountdownTimerService
      // (which reports false — nothing running), not the untouched beatCursor.
      expect(fixture.componentInstance.isPaused()).toBe(false)
    })
  })

  describe('countdown expiry', () => {
    afterEach(() => vi.useRealTimers())

    async function started() {
      create(
        { version: 1, triadShapeDrillId: 'drill-1' },
        { ...DRILL, timer: { mode: 'countdown', seconds: 10 } },
      )
      await fixture.whenStable()
      fixture.detectChanges()
      vi.useFakeTimers()
      fixture.componentInstance.start()
      return fixture.componentInstance
    }

    it('moves on by itself when the countdown runs out, with a single timer', async () => {
      const component = await started()

      vi.advanceTimersByTime(10_000)

      expect(component.cursorIndex()).toBe(1)
      expect(liveTimers()).toBe(1)
    })

    it('does not restart the countdown when asked to advance while paused', async () => {
      const component = await started()
      component.pause()

      component.advance()

      expect(component.cursorIndex()).toBe(0)
      expect(liveTimers()).toBe(0)
    })

    it('leaves no timer after finishing early or being destroyed', async () => {
      const component = await started()
      component.finish()
      expect(liveTimers()).toBe(0)

      component.start()
      fixture.destroy()
      expect(liveTimers()).toBe(0)
    })
  })
})
