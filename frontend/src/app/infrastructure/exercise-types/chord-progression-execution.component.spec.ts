import { vi, type Mock } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideTranslateService } from '@ngx-translate/core'
import { ChordProgressionExecutionComponent } from './chord-progression-execution.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

const PAYLOAD = {
  version: 1,
  mode: 'major',
  degrees: [{ degree: 1, quality: 'major' }],
  strummingPatternRef: null,
  generationMode: 'fixed',
  randomConstraints: null,
}

describe('ChordProgressionExecutionComponent', () => {
  let fixture: ComponentFixture<ChordProgressionExecutionComponent>

  function create() {
    const strummingSvc: { getById: Mock<() => Promise<StrummingPattern>> } = {
      getById: vi.fn<() => Promise<StrummingPattern>>(),
    }
    TestBed.configureTestingModule({
      imports: [ChordProgressionExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: StrummingPatternService, useValue: strummingSvc },
      ],
    })
    fixture = TestBed.createComponent(ChordProgressionExecutionComponent)
    fixture.componentRef.setInput('payload', PAYLOAD)
    fixture.detectChanges()
    return fixture
  }

  afterEach(() => fixture.componentInstance.ngOnDestroy())

  it('emits completed(null) — not auto-evaluatable — when finishing', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    const emitted: (boolean | null)[] = []
    fixture.componentInstance.completed.subscribe((v: boolean | null) => emitted.push(v))

    fixture.componentInstance.finish()

    expect(emitted).toEqual([null])
  })

  it('supports pause/resume', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    fixture.componentInstance.start()
    expect(fixture.componentInstance.isPaused()).toBe(false)

    fixture.componentInstance.pause()
    expect(fixture.componentInstance.isPaused()).toBe(true)

    fixture.componentInstance.resume()
    expect(fixture.componentInstance.isPaused()).toBe(false)
  })

  it('defaults maximized to false (issue #377)', async () => {
    create()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.componentInstance.maximized).toBe(false)
  })
})

const names = ['G', 'D', 'Em', 'C', 'G', 'D']
const SONG_BEATS = [4, 2, 2, 4, 2, 2]

const frozen = (chords: { name: string; beats: number }[], bars = 1, strokes = [0]) => ({
  version: 2,
  harmony: 'chords',
  chords: chords.map((c, i) => ({ id: `e${i}`, chordId: c.name, fingeringId: null, ...c })),
  strummingPatternRef: 'p',
  strummingPattern: {
    id: 'p',
    name: 'Pattern',
    timeSignature: '4/4',
    subdivision: 'eighth',
    bars,
    pattern: strokes.map((beat) => ({ beat, stroke: 'down' })),
  },
  config: { beatsPerChord: 4 },
})
const SONG = frozen(names.map((name, i) => ({ name, beats: SONG_BEATS[i]! })))

describe('ChordProgressionExecutionComponent with a controlled clock', () => {
  let fixture: ComponentFixture<ChordProgressionExecutionComponent>
  let getById: Mock

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    fixture.componentInstance.ngOnDestroy()
    vi.useRealTimers()
  })

  async function run(payload: Record<string, unknown>, bpm: number) {
    getById = vi.fn().mockRejectedValue(new Error('library unreachable'))
    TestBed.configureTestingModule({
      imports: [ChordProgressionExecutionComponent],
      providers: [
        provideTranslateService({ lang: 'es' }),
        { provide: StrummingPatternService, useValue: { getById } },
      ],
    })
    fixture = TestBed.createComponent(ChordProgressionExecutionComponent)
    fixture.componentRef.setInput('payload', payload)
    fixture.componentRef.setInput('bpm', bpm)
    fixture.detectChanges()
    await vi.advanceTimersByTimeAsync(0)
    fixture.componentInstance.start()
    return fixture.componentInstance
  }

  /** Seconds at which the chord on screen changes, and to which one. */
  async function changes(comp: ChordProgressionExecutionComponent, seconds: number) {
    const seen: [number, string][] = [[0, comp.current()!.label]]
    let index = comp.cursorIndex()
    for (let ms = 125; ms <= seconds * 1000; ms += 125) {
      await vi.advanceTimersByTimeAsync(125)
      if (comp.cursorIndex() !== index) {
        index = comp.cursorIndex()
        seen.push([ms / 1000, comp.current()!.label])
      }
    }
    return seen
  }

  it('plays the example for two turns at 60 BPM', async () => {
    const comp = await run(SONG, 60)
    const turn = (from: number) => [0, 4, 6, 8, 12, 14].map((s, i) => [from + s, names[i]])
    expect(await changes(comp, 32)).toEqual([...turn(0), ...turn(16), [32, 'G']])
    expect(getById).not.toHaveBeenCalled()
  })

  it('takes 12 seconds per turn at 80 BPM', async () => {
    const comp = await run(SONG, 80)
    const starts = (await changes(comp, 24)).filter(([, name]) => name === 'G').map(([s]) => s)
    // Each turn has two G, at 0 and 9 s of its 12 s.
    expect(starts).toEqual([0, 9, 12, 21, 24])
  })

  it('goes on with the third pulse of the pattern from D to Em, and announces G last', async () => {
    const comp = await run(SONG, 60)
    await vi.advanceTimersByTimeAsync(6000)
    expect(comp.current()!.label).toBe('Em')
    expect(comp.cell() % 8).toBe(4) // third pulse, eighth-note grid
    await vi.advanceTimersByTimeAsync(8000)
    expect([comp.current()!.label, comp.next()!.label]).toEqual(['D', 'G'])
  })

  it('pauses just before a change and resumes where it was', async () => {
    const comp = await run(SONG, 60)
    await vi.advanceTimersByTimeAsync(3900)
    comp.pause()
    await vi.advanceTimersByTimeAsync(10_000)
    expect([comp.current()!.label, comp.remaining()]).toEqual(['G', 1])
    comp.resume()
    await vi.advanceTimersByTimeAsync(99)
    expect(comp.current()!.label).toBe('G')
    await vi.advanceTimersByTimeAsync(1)
    expect(comp.current()!.label).toBe('D')
  })

  it('tells two equal chords apart and holds one for six pulses', async () => {
    const comp = await run(
      frozen([
        { name: 'G', beats: 6 },
        { name: 'G', beats: 2 },
      ]),
      60,
    )
    await vi.advanceTimersByTimeAsync(5000)
    expect([comp.cursorIndex(), comp.remaining(), comp.bar()]).toEqual([0, 1, 1])
    await vi.advanceTimersByTimeAsync(1000)
    expect([comp.cursorIndex(), comp.remaining()]).toEqual([1, 2])
  })

  it('adds no stroke where the pattern is silent at a change', async () => {
    const comp = await run(SONG, 60) // only the first cell of each bar is played
    await vi.advanceTimersByTimeAsync(6000)
    fixture.detectChanges()
    const active = fixture.nativeElement.querySelector('.cell--active') as HTMLElement
    expect(comp.current()!.label).toBe('Em')
    expect(active.getAttribute('data-stroke')).toBeNull()
  })

  it('cycles a 2-bar pattern and a 3-bar progression without jumps', async () => {
    const comp = await run(
      frozen(
        ['C', 'F', 'G'].map((name) => ({ name, beats: 4 })),
        2,
        [0, 8],
      ),
      60,
    )
    await vi.advanceTimersByTimeAsync(12_000)
    // Second turn of the chords, but the second bar of the pattern.
    expect([comp.current()!.label, comp.cell() % 16]).toEqual(['C', 8])
    await vi.advanceTimersByTimeAsync(12_000)
    expect([comp.current()!.label, comp.cell() % 16]).toEqual(['C', 0])
  })

  it('still plays a Practice frozen before this version, by degrees', async () => {
    const legacy = {
      version: 1,
      mode: 'major',
      degrees: [
        { degree: 1, quality: 'major' },
        { degree: 5, quality: 'major' },
      ],
      strummingPatternRef: 'old',
      generationMode: 'fixed',
      config: { beatsPerChord: 2 },
    }
    const comp = await run(legacy, 60)
    expect(getById).toHaveBeenCalledWith('old')
    expect([comp.current()!.label, comp.current()!.detail]).toEqual(['C', 'I'])
    await vi.advanceTimersByTimeAsync(2000)
    expect(comp.current()!.label).toBe('G')
    comp.onKeyChange('G')
    expect(comp.current()!.label).toBe('D')
  })
})
