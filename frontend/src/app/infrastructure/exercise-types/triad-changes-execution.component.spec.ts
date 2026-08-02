import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { TranslateService, provideTranslateService } from '@ngx-translate/core'
import { TriadChangesExecutionComponent } from './triad-changes-execution.component'
import { TriadDrillService } from '../../application/triad-drill.service'
import { TriadShapeService } from '../../application/triad-shape.service'
import { ScaleService } from '../../application/scale.service'
import { FretboardSvgComponent } from '../shared/fretboard-svg.component'
import { resolveAbsolutePositions, averageFret } from '../../domain/triad-shape-resolution'
import type { TriadDrill } from '../../domain/triad-drill'
import type { TriadShape } from '../../domain/triad-shape'
import type { Scale } from '../../domain/scale'

// C major scale: degree 0 = I (major, root C), matches TriadShape's own
// supported qualities by construction (deriveScaleDegrees always returns one
// of the 4 — see triad-changes-execution.component.ts's SUPPORTED_QUALITIES
// comment).
const SCALE: Scale = {
  id: 'scale-1',
  root: 'C',
  scaleTypeId: 'st-1',
  scaleType: {
    id: 'st-1',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  name: 'C Major',
  fingerings: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

function mkShape(inversion: 'root' | 'first' | 'second', notes: TriadShape['notes']): TriadShape {
  return {
    id: `shape-major-432-${inversion}`,
    quality: 'major',
    stringSet: '4-3-2',
    inversion,
    notes,
    source: 'seed',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

// major/4-3-2/root canonical notes (computeCanonicalTriadShapeNotes on the backend).
const SHAPE_ROOT = mkShape('root', [
  { string: 4, fretOffset: 2 },
  { string: 3, fretOffset: 1 },
  { string: 2, fretOffset: 0 },
])
// Small, plausible offsets — resolves within a wide fret window.
const SHAPE_FIRST = mkShape('first', [
  { string: 4, fretOffset: 0 },
  { string: 3, fretOffset: 2 },
  { string: 2, fretOffset: 3 },
])
// One note (string 2) has a huge offset relative to the others — pushes that
// note's resolved fret far out of any reasonable window, without affecting
// the other two notes' own resolved frets (only the *difference* matters).
const SHAPE_SECOND_OUT_OF_RANGE = mkShape('second', [
  { string: 4, fretOffset: 0 },
  { string: 3, fretOffset: 0 },
  { string: 2, fretOffset: 20 },
])
// Small, plausible offsets, same shape as SHAPE_FIRST — resolves within a
// wide fret window (root='C' -> frets [5,7,8]), unlike
// SHAPE_SECOND_OUT_OF_RANGE which is deliberately never in range.
const SHAPE_SECOND_IN_RANGE = mkShape('second', [
  { string: 4, fretOffset: 0 },
  { string: 3, fretOffset: 2 },
  { string: 2, fretOffset: 3 },
])

const DRILL_FIXED: TriadDrill = {
  id: 'drill-1',
  name: 'Test drill',
  scaleId: 'scale-1',
  selectedDegrees: [0],
  stringSets: ['4-3-2'],
  inversionMode: 'fixed',
  inversion: 'root',
  fretFrom: 0,
  fretTo: 22,
  sequenceLength: 8,
  advanceMode: 'manual',
  beatsPerChord: 4,
  source: 'user',
  createdAt: '2026-01-01T00:00:00Z',
}

const I18N: Record<string, string> = {
  'library.triad_shape.quality.major': 'Mayor',
  'library.triad_shape.string_set.4-3-2': 'Cuerdas 4-3-2',
  'library.triad_shape.inversion.root': 'Raíz',
  'library.triad_shape.inversion.first': '1ª inversión',
  'library.triad_shape.inversion.second': '2ª inversión',
}

// fixture.whenStable() alone isn't reliable here: ngOnInit chains two
// sequential awaits (drill fetch, then Promise.all([scale, shapes])), and
// the zone-testing harness's stability tracking doesn't always wait past the
// first hop. Flushing several extra microtask ticks makes this deterministic.
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve()
  }
}

describe('TriadChangesExecutionComponent', () => {
  let fixture: ComponentFixture<TriadChangesExecutionComponent>
  let drillSvc: { getById: Mock<() => Promise<TriadDrill>> }
  let scaleSvc: { getById: Mock<() => Promise<Scale>> }
  let shapeSvc: { getAll: Mock<() => Promise<TriadShape[]>> }

  function create(
    drill: TriadDrill = DRILL_FIXED,
    shapes: TriadShape[] = [SHAPE_ROOT, SHAPE_FIRST, SHAPE_SECOND_OUT_OF_RANGE],
    extraPayload: Record<string, unknown> = {},
  ) {
    drillSvc = { getById: vi.fn<() => Promise<TriadDrill>>().mockResolvedValue(drill) }
    scaleSvc = { getById: vi.fn<() => Promise<Scale>>().mockResolvedValue(SCALE) }
    shapeSvc = { getAll: vi.fn<() => Promise<TriadShape[]>>().mockResolvedValue(shapes) }
    TestBed.configureTestingModule({
      imports: [TriadChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: TriadDrillService, useValue: drillSvc },
        { provide: ScaleService, useValue: scaleSvc },
        { provide: TriadShapeService, useValue: shapeSvc },
      ],
    })
    fixture = TestBed.createComponent(TriadChangesExecutionComponent)
    vi.spyOn(TestBed.inject(TranslateService), 'instant').mockImplementation(
      (k: string) => I18N[k] ?? k,
    )
    fixture.componentRef.setInput('payload', {
      version: 1,
      triadDrillId: drill.id,
      ...extraPayload,
    })
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('self-loads its TriadDrill, Scale, and TriadShapes from payload.triadDrillId', async () => {
    create()
    await settle()
    fixture.detectChanges()

    expect(drillSvc.getById).toHaveBeenCalledWith('drill-1')
    expect(scaleSvc.getById).toHaveBeenCalledWith('scale-1')
    expect(shapeSvc.getAll).toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(false)
  })

  it('sets drillError when the payload has no triadDrillId', async () => {
    drillSvc = { getById: vi.fn<() => Promise<TriadDrill>>() }
    scaleSvc = { getById: vi.fn<() => Promise<Scale>>() }
    shapeSvc = { getAll: vi.fn<() => Promise<TriadShape[]>>() }
    TestBed.configureTestingModule({
      imports: [TriadChangesExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: TriadDrillService, useValue: drillSvc },
        { provide: ScaleService, useValue: scaleSvc },
        { provide: TriadShapeService, useValue: shapeSvc },
      ],
    })
    fixture = TestBed.createComponent(TriadChangesExecutionComponent)
    fixture.componentRef.setInput('payload', { version: 1 })
    fixture.detectChanges()
    await settle()
    fixture.detectChanges()

    expect(drillSvc.getById).not.toHaveBeenCalled()
    expect(fixture.componentInstance.drillError()).toBe(true)
  })

  describe('sequence generation — fixed mode (issue #519)', () => {
    it('start() called before the drill/scale/shapes fetch resolves still populates the sequence once data arrives (Quick Practice auto-start race, issue: blank execution screen)', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      // No `await settle()` here — Quick Practice's auto-start
      // (practice-execution-page.component.ts) calls start() synchronously
      // right after the dynamic component is created, in the same tick,
      // before ngOnInit's async drill/scale/shapes fetch has any chance to
      // resolve.
      fixture.componentInstance.start()

      await settle()
      fixture.detectChanges()

      expect(fixture.componentInstance.drill()).not.toBeNull()
      expect(fixture.componentInstance.sequence()).toHaveLength(DRILL_FIXED.sequenceLength)
      expect(fixture.componentInstance.current()).not.toBeNull()
    })

    it('produces exactly drill.sequenceLength entries, one per unit, using the drill’s own fixed inversion', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence).toHaveLength(DRILL_FIXED.sequenceLength)
      for (const entry of sequence) {
        expect(entry).toMatchObject({
          degreeIndex: 0,
          root: 'C',
          quality: 'major',
          stringSet: '4-3-2',
          inversion: 'root',
        })
      }
    })
  })

  describe('sequence generation — all_three mode (issue #519)', () => {
    it('expands each unit into 3 entries, in root → first → second order, when all are in range', async () => {
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'all_three',
        inversion: null,
        fretTo: 22,
      }
      create(drill, [SHAPE_ROOT, SHAPE_FIRST])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      // Grouped in consecutive triples per unit — check the invariant on the
      // first group.
      expect(sequence[0]).toMatchObject({ inversion: 'root' })
      expect(sequence[1]).toMatchObject({ inversion: 'first' })
      expect(sequence.every((e) => e.degreeIndex === 0 && e.stringSet === '4-3-2')).toBe(true)
    })

    it('drops an individual inversion whose resolved position falls outside fretFrom–fretTo, keeping the others in order', async () => {
      // For root='C': SHAPE_ROOT resolves to frets [10,9,8], SHAPE_FIRST to
      // [2,4,5] — both fit within [0,10]. SHAPE_SECOND_OUT_OF_RANGE's
      // engineered huge offset resolves string 2 to fret 25, well outside it.
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'all_three',
        inversion: null,
        fretFrom: 0,
        fretTo: 10,
      }
      create(drill, [SHAPE_ROOT, SHAPE_FIRST, SHAPE_SECOND_OUT_OF_RANGE])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence.length).toBeGreaterThan(0)
      expect(sequence.every((e) => e.inversion !== 'second')).toBe(true)
      expect(sequence.some((e) => e.inversion === 'root')).toBe(true)
      expect(sequence.some((e) => e.inversion === 'first')).toBe(true)
    })

    it('never hangs and always returns at least one entry, even when nothing satisfies the fret window', async () => {
      const impossible: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'all_three',
        inversion: null,
        fretFrom: 0,
        fretTo: 0,
      }
      create(impossible, [SHAPE_ROOT, SHAPE_FIRST, SHAPE_SECOND_OUT_OF_RANGE])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(fixture.componentInstance.sequence().length).toBeGreaterThan(0)
    })

    it('sequenceLength counts final chords, not degrees drawn — overshoots to the next multiple of 3 rather than truncating a unit', async () => {
      // Single degree/stringSet always drawn, so each unit deterministically
      // contributes exactly 3 in-range chords (root/first/second). With
      // sequenceLength: 8, the loop must keep expanding past 8 up to the
      // next full unit boundary (9 = 3×3) rather than cutting the 3rd
      // unit's expansion short at 8.
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'all_three',
        inversion: null,
        fretTo: 22,
        sequenceLength: 8,
      }
      create(drill, [SHAPE_ROOT, SHAPE_FIRST, SHAPE_SECOND_IN_RANGE])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence).toHaveLength(9)
      expect(sequence.map((e) => e.inversion)).toEqual([
        'root',
        'first',
        'second',
        'root',
        'first',
        'second',
        'root',
        'first',
        'second',
      ])
    })
  })

  describe('sequence generation — closest mode (issue #519)', () => {
    it('falls back to the root inversion on the very first unit of the session', async () => {
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'closest',
        inversion: null,
        fretTo: 22,
      }
      create(drill, [SHAPE_ROOT, SHAPE_FIRST])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      expect(sequence.length).toBeGreaterThan(0)
      expect(sequence[0]).toMatchObject({ inversion: 'root' })
    })

    it('produces exactly drill.sequenceLength entries, one per unit (never expands like all_three)', async () => {
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'closest',
        inversion: null,
        fretTo: 22,
      }
      create(drill, [SHAPE_ROOT, SHAPE_FIRST])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const sequence = fixture.componentInstance.sequence()

      // Only one degree/stringSet is ever drawn (drill has just one of each),
      // so every unit's positions are identical to the previous unit's — the
      // closest inversion to "itself" is always the same one it just played,
      // which stays pinned at 'root' round after round (distance 0 always wins).
      expect(sequence).toHaveLength(drill.sequenceLength)
      expect(sequence.every((e) => e.inversion === 'root')).toBe(true)
    })

    it('drops an individual inversion whose resolved position falls outside fretFrom–fretTo, same as all_three', async () => {
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'closest',
        inversion: null,
        fretFrom: 0,
        fretTo: 10,
      }
      // Only SHAPE_SECOND_OUT_OF_RANGE available — every attempt must be
      // retried/redrawn since 'root' isn't even a candidate here; still
      // terminates and returns something rather than hanging.
      create(drill, [SHAPE_SECOND_OUT_OF_RANGE])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(fixture.componentInstance.sequence().length).toBeGreaterThan(0)
    })

    it('never hangs and always returns at least one entry, even when nothing satisfies the fret window', async () => {
      const impossible: TriadDrill = {
        ...DRILL_FIXED,
        inversionMode: 'closest',
        inversion: null,
        fretFrom: 0,
        fretTo: 0,
      }
      create(impossible, [SHAPE_ROOT, SHAPE_FIRST, SHAPE_SECOND_OUT_OF_RANGE])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(fixture.componentInstance.sequence().length).toBeGreaterThan(0)
    })

    it('carries the voice-leading reference across a sequence reloop instead of resetting it (issue #519, #510 continuity)', async () => {
      // Two degrees (C major scale: I=root C, IV=root F, both major quality)
      // so the candidate set genuinely differs round to round — with a
      // single degree the closest choice trivially stays pinned to whatever
      // was picked before (self-distance 0 always wins), which wouldn't
      // distinguish "reference preserved" from "reference wrongly reset".
      const drill: TriadDrill = {
        ...DRILL_FIXED,
        selectedDegrees: [0, 3],
        inversionMode: 'closest',
        inversion: null,
        fretTo: 22,
        sequenceLength: 1, // forces every advance() to reload a fresh 1-chord sequence
      }
      const randomSpy = vi.spyOn(Math, 'random')
      try {
        // Round 1 (start()): force degreeIndex 0 (root C); no previous
        // position exists yet, so this falls back to 'root' regardless.
        randomSpy.mockReturnValueOnce(0.1).mockReturnValueOnce(0.1)
        create(drill, [SHAPE_ROOT, SHAPE_FIRST])
        await settle()
        fixture.detectChanges()

        fixture.componentInstance.start()
        const round1 = fixture.componentInstance.current()!
        expect(round1).toMatchObject({ degreeIndex: 0, root: 'C', inversion: 'root' })

        // Round 2 (reloop via advance()): force degreeIndex 3 (root F).
        randomSpy.mockReturnValueOnce(0.9).mockReturnValueOnce(0.1)
        fixture.componentInstance.cursorIndex.set(fixture.componentInstance.sequence().length - 1)
        fixture.componentInstance.advance()
        const round2 = fixture.componentInstance.current()!
        expect(round2.degreeIndex).toBe(3)

        // Root='C' avg fret 9 (round1's actual position) is the correct
        // voice-leading reference for round2. Root='F': the 'root' shape
        // resolves much lower (avg 2, distance 7) while 'first' resolves
        // much closer to 9 (avg 8.67, distance 0.33) — so the only way
        // round2 picks 'first' is if lastGeneratedEntry genuinely carried
        // round1's real position across the reloop; a wrongly-reset
        // reference would fall back to 'root' instead.
        const prevAvg = averageFret(resolveAbsolutePositions(SHAPE_ROOT, 'C'))
        const rootAvgF = averageFret(resolveAbsolutePositions(SHAPE_ROOT, 'F'))
        const firstAvgF = averageFret(resolveAbsolutePositions(SHAPE_FIRST, 'F'))
        const expectedInversion =
          Math.abs(rootAvgF - prevAvg) <= Math.abs(firstAvgF - prevAvg) ? 'root' : 'first'
        expect(expectedInversion).toBe('first') // sanity-check the fixture is actually discriminating
        expect(round2.inversion).toBe(expectedInversion)
      } finally {
        randomSpy.mockRestore()
      }
    })
  })

  describe('romanFor / currentLabel / currentSubtitle', () => {
    it('formats the Roman numeral, root + translated quality, and translated stringSet · inversion', async () => {
      create()
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.romanFor(0)).toBe('I')
      expect(fixture.componentInstance.currentLabel()).toBe('C Mayor')
      expect(fixture.componentInstance.currentSubtitle()).toBe('Cuerdas 4-3-2 · Raíz')
    })
  })

  describe('advance / finish', () => {
    it('advance() moves the cursor to the next entry without regenerating the sequence', async () => {
      create()
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      const originalSequence = fixture.componentInstance.sequence()
      fixture.componentInstance.cursorIndex.set(originalSequence.length - 2)

      fixture.componentInstance.advance()

      expect(fixture.componentInstance.cursorIndex()).toBe(originalSequence.length - 1)
      expect(fixture.componentInstance.sequence()).toBe(originalSequence)
    })

    it('advance() past the last entry draws a fresh sequence and resets the cursor (loop, issue #519)', async () => {
      const shortDrill: TriadDrill = { ...DRILL_FIXED, sequenceLength: 3 }
      create(shortDrill, [SHAPE_ROOT])
      await settle()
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

    it('emits completed(null) when finishing', async () => {
      create()
      await settle()
      fixture.detectChanges()

      const emitted: (boolean | null)[] = []
      fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))
      fixture.componentInstance.finish()

      expect(emitted).toEqual([null])
    })
  })

  describe('bpm advance mode', () => {
    it('supports pause/resume via BeatCursorService', async () => {
      const bpmDrill: TriadDrill = { ...DRILL_FIXED, advanceMode: 'bpm' }
      create(bpmDrill, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(fixture.componentInstance.isPaused()).toBe(false)

      fixture.componentInstance.pause()
      expect(fixture.componentInstance.isPaused()).toBe(true)

      fixture.componentInstance.resume()
      expect(fixture.componentInstance.isPaused()).toBe(false)
    })
  })

  describe('fretboard diagram (issue #520)', () => {
    it('always shows all 6 strings and the drill’s own fretFrom–fretTo, not a per-chord cropped window', async () => {
      const wideDrill: TriadDrill = { ...DRILL_FIXED, fretFrom: 0, fretTo: 22 }
      create(wideDrill, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      fixture.detectChanges()

      const diagram = fixture.debugElement.query(By.directive(FretboardSvgComponent))
      const instance = diagram.componentInstance as FretboardSvgComponent
      expect(instance.strings()).toEqual([1, 2, 3, 4, 5, 6])
      expect(instance.fretFrom()).toBe(wideDrill.fretFrom)
      expect(instance.fretTo()).toBe(wideDrill.fretTo)
    })
  })

  describe('labelMode (issue #521)', () => {
    // C major/4-3-2/root resolves to string4/fret10=C, string3/fret9=E,
    // string2/fret8=G — root, major third, perfect fifth.
    it('defaults to note labels', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.labelMode()).toBe('note')
      const labels = fixture.componentInstance.markers().map((m) => m.label)
      expect(labels.sort()).toEqual(['C', 'E', 'G'])
    })

    it('honors payload.labelMode as the starting default', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT], { labelMode: 'interval' })
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.labelMode()).toBe('interval')
      const labels = fixture.componentInstance.markers().map((m) => m.label)
      expect(labels.sort()).toEqual(['1', '3', '5'])
    })

    it('toggling live switches every marker label without re-fetching drill/scale/shape data', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(scaleSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)

      fixture.componentInstance.labelMode.set('interval')
      const labels = fixture.componentInstance.markers().map((m) => m.label)

      expect(labels.sort()).toEqual(['1', '3', '5'])
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(scaleSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })

  describe('viewScope (issue #522)', () => {
    it('defaults to current scope, showing only the active chord’s markers', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.viewScope()).toBe('current')
      const markers = fixture.componentInstance.markers()
      expect(markers).toHaveLength(3)
      expect(markers.every((m) => m.filled !== false)).toBe(true)
    })

    it('honors payload.viewScope as the starting default', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT], { viewScope: 'sequence' })
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()

      expect(fixture.componentInstance.viewScope()).toBe('sequence')
    })

    it('sequence scope overlays every chord in the sequence — the active one filled with a label, every other one hollow/muted', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT, SHAPE_FIRST])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      fixture.componentInstance.viewScope.set('sequence')
      fixture.componentInstance.sequence.set([
        { degreeIndex: 0, root: 'C', quality: 'major', stringSet: '4-3-2', inversion: 'root' },
        { degreeIndex: 3, root: 'F', quality: 'major', stringSet: '4-3-2', inversion: 'first' },
      ])
      fixture.componentInstance.cursorIndex.set(0)

      const positionsCurrent = resolveAbsolutePositions(SHAPE_ROOT, 'C')
      const positionsPending = resolveAbsolutePositions(SHAPE_FIRST, 'F')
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

    it('toggling live switches scope without re-fetching drill/scale/shape data', async () => {
      create(DRILL_FIXED, [SHAPE_ROOT])
      await settle()
      fixture.detectChanges()

      fixture.componentInstance.start()
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(scaleSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)

      fixture.componentInstance.viewScope.set('sequence')

      expect(fixture.componentInstance.viewScope()).toBe('sequence')
      expect(drillSvc.getById).toHaveBeenCalledTimes(1)
      expect(scaleSvc.getById).toHaveBeenCalledTimes(1)
      expect(shapeSvc.getAll).toHaveBeenCalledTimes(1)
    })
  })
})
