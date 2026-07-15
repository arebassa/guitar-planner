import { vi } from 'vitest'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ChordDiagramComponent } from './chord-diagram.component'
import type { ChordFingeringData } from '../../domain/chord-fingering'

const chordCalls: unknown[][] = []
const configureCalls: unknown[][] = []

const chordApi = {
  chord: vi.fn((...args: unknown[]) => {
    chordCalls.push(args)
    return chordApi
  }),
  configure: vi.fn((...args: unknown[]) => {
    configureCalls.push(args)
    return chordApi
  }),
  draw: vi.fn(() => ({ width: 400, height: 400 })),
}

vi.mock('svguitar', () => ({
  OPEN: 'OPEN_SENTINEL',
  SILENT: 'SILENT_SENTINEL',
  BarreChordStyle: { RECTANGLE: 'rectangle', ARC: 'arc' },
  // `new SVGuitarChord(el)` requires a real constructor function — an arrow
  // function (or vi.fn(() => ...)) can't be invoked with `new`.
  SVGuitarChord: vi.fn().mockImplementation(function SVGuitarChord() {
    return chordApi
  }),
}))

// Mirrors the real "Posición 2" fingering for chord A: a barre at fret 2
// across strings 4-2, an extra finger at fret 5 on string 1, string 5 open,
// string 6 muted.
const FINGERING_WITH_BARRE: ChordFingeringData = {
  version: 1,
  startFret: 2,
  strings: [
    { type: 'fret', fret: 5 },
    { type: 'fret', fret: 2 },
    { type: 'fret', fret: 2 },
    { type: 'fret', fret: 2 },
    { type: 'open' },
    { type: 'muted' },
  ],
  barre: { fret: 2, fromString: 4, toString: 2 },
}

describe('ChordDiagramComponent', () => {
  let fixture: ComponentFixture<ChordDiagramComponent>

  beforeEach(() => {
    chordCalls.length = 0
    configureCalls.length = 0
    TestBed.configureTestingModule({ imports: [ChordDiagramComponent] })
  })

  function create(
    overrides: {
      displayMode?: ChordDiagramComponent['displayMode']
      root?: ChordDiagramComponent['root']
    } = {},
  ) {
    fixture = TestBed.createComponent(ChordDiagramComponent)
    fixture.componentRef.setInput('fingeringData', FINGERING_WITH_BARRE)
    if (overrides.displayMode !== undefined) {
      fixture.componentRef.setInput('displayMode', overrides.displayMode)
    }
    if (overrides.root !== undefined) {
      fixture.componentRef.setInput('root', overrides.root)
    }
    fixture.detectChanges()
    // ngOnChanges kicks off an async render() (awaits the dynamic `import('svguitar')`,
    // mocked above) that Angular's zone doesn't reliably track — flush microtasks
    // directly rather than relying on fixture.whenStable().
    return new Promise((resolve) => setTimeout(resolve, 0))
  }

  it('configures svguitar with the app palette instead of the default light background', async () => {
    await create()
    const [settings] = configureCalls[0]
    expect(settings).toMatchObject({
      backgroundColor: 'transparent',
      // Global fallback — svguitar's open/muted-string (X/O) indicators only
      // ever read this, with no dedicated setting of their own.
      color: 'var(--text-color-secondary)',
      stringColor: 'var(--text-color-secondary)',
      fretColor: 'var(--text-color-secondary)',
      fingerColor: 'var(--primary-color)',
      fingerTextColor: 'var(--primary-color-text)',
      // svguitar's default 'rectangle' barre style hardcodes its fill to
      // black, ignoring every color setting — 'arc' is the only style that
      // actually respects fingerColor.
      barreChordStyle: 'arc',
    })
  })

  it('draws the barre and unlabeled fingers when displayMode is "none"', async () => {
    await create({ displayMode: 'none' })
    const [{ barres, fingers }] = chordCalls[0] as [{ barres: unknown[]; fingers: unknown[] }]
    expect(barres).toEqual([{ fret: 1, fromString: 4, toString: 2 }])
    // string 1 (index 0), fret 5, relative to startFret 2 => relative fret 4
    expect(fingers).toContainEqual([1, 4])
  })

  it('omits the barre and labels every fretted string with its note when displayMode is "note"', async () => {
    await create({ displayMode: 'note' })
    const [{ barres, fingers }] = chordCalls[0] as [
      { barres: unknown[]; fingers: [number, number, { text: string }?][] },
    ]
    expect(barres).toEqual([])
    // string 1, fret 5 => E4 open semitone 4, (4+5)%12=9 => 'A'
    expect(fingers.find((f) => f[0] === 1)).toEqual([1, 4, { text: 'A' }])
    // string 4 (covered by the barre), fret 2 => D open semitone 2, (2+2)%12=4 => 'E'
    expect(fingers.find((f) => f[0] === 4)).toEqual([4, 1, { text: 'E' }])
    // open/muted strings never get a text label
    expect(fingers.find((f) => f[0] === 5)).toEqual([5, 'OPEN_SENTINEL'])
    expect(fingers.find((f) => f[0] === 6)).toEqual([6, 'SILENT_SENTINEL'])
  })

  it('labels every fretted string with its interval from the chord root when displayMode is "interval"', async () => {
    await create({ displayMode: 'interval', root: 'A' })
    const [{ fingers }] = chordCalls[0] as [{ fingers: [number, number, { text: string }?][] }]
    // string 1 note is A, root is A => interval '1'
    expect(fingers.find((f) => f[0] === 1)).toEqual([1, 4, { text: '1' }])
  })

  it('falls back gracefully with no text when root is not a recognized chromatic root', async () => {
    await create({ displayMode: 'interval', root: null })
    const [{ fingers }] = chordCalls[0] as [{ fingers: [number, number, { text: string }?][] }]
    expect(fingers.find((f) => f[0] === 1)).toEqual([1, 4])
  })
})
