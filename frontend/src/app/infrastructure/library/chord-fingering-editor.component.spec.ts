import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { FormGroup } from '@angular/forms'
import {
  CAGED_SHAPE_OPTIONS,
  ChordFingeringEditorComponent,
  createChordFingeringFormControls,
  extractChordFingeringData,
} from './chord-fingering-editor.component'
import type { StringState, BarreData } from '../../domain/chord-fingering'

// SVG layout constants mirrored from the component
const ML = 28
const MT = 46
const SS = 44
const FS = 50
const FRET_ROWS = 5

function makeForm() {
  return new FormGroup({ ...createChordFingeringFormControls() })
}

// ─── Pure utility functions ───────────────────────────────────────────────────

describe('createChordFingeringFormControls', () => {
  it('initialises with 6 open strings', () => {
    const strings = makeForm().controls.strings.value
    expect(strings).toHaveLength(6)
    strings.forEach((s) => expect(s.type).toBe('open'))
  })

  it('initialises startFret to 1', () => {
    expect(makeForm().controls.startFret.value).toBe(1)
  })

  it('initialises barre to null', () => {
    expect(makeForm().controls.barre.value).toBeNull()
  })

  it('initialises cagedShape to null', () => {
    expect(makeForm().controls.cagedShape.value).toBeNull()
  })

  it('marks form invalid when label is empty', () => {
    expect(makeForm().controls.label.invalid).toBe(true)
  })

  it('marks form valid when label is set', () => {
    const form = makeForm()
    form.controls.label.setValue('Am - pos 1')
    expect(form.controls.label.valid).toBe(true)
  })
})

describe('CAGED_SHAPE_OPTIONS', () => {
  it('lists the 5 CAGED shape letters in order', () => {
    expect(CAGED_SHAPE_OPTIONS.map((o) => o.value)).toEqual(['C', 'A', 'G', 'E', 'D'])
  })
})

describe('extractChordFingeringData', () => {
  it('extracts all fields with version 1', () => {
    const form = makeForm()
    form.controls.startFret.setValue(3)
    const strings: StringState[] = [
      { type: 'fret', fret: 3 },
      { type: 'open' },
      { type: 'muted' },
      { type: 'fret', fret: 5 },
      { type: 'open' },
      { type: 'open' },
    ]
    form.controls.strings.setValue(strings)
    const barre: BarreData = { fret: 3, fromString: 6, toString: 1 }
    form.controls.barre.setValue(barre)

    const data = extractChordFingeringData(form)

    expect(data.version).toBe(1)
    expect(data.startFret).toBe(3)
    expect(data.strings).toEqual(strings)
    expect(data.barre).toEqual(barre)
  })

  it('returns null barre when form barre is null', () => {
    expect(extractChordFingeringData(makeForm()).barre).toBeNull()
  })
})

// ─── Component class ──────────────────────────────────────────────────────────

describe('ChordFingeringEditorComponent', () => {
  let component: ChordFingeringEditorComponent
  let form: FormGroup<ReturnType<typeof createChordFingeringFormControls>>

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents()
    const injector = TestBed.inject(EnvironmentInjector)

    // Instantiate in an injection context to satisfy inject(DestroyRef) class field
    component = runInInjectionContext(injector, () => new ChordFingeringEditorComponent())

    form = makeForm()
    component.form = form
    component.ngOnInit()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    TestBed.resetTestingModule()
  })

  // ── SVG geometry helpers ──────────────────────────────────────────────────

  describe('colX', () => {
    it('returns ML for column 0', () => expect(component.colX(0)).toBe(ML))
    it('returns ML + 5*SS for column 5', () => expect(component.colX(5)).toBe(ML + 5 * SS))
    it('is linear with spacing SS', () => expect(component.colX(3) - component.colX(2)).toBe(SS))
  })

  describe('strX', () => {
    it('maps si=0 (high-e) to rightmost column', () =>
      expect(component.strX(0)).toBe(component.colX(5)))
    it('maps si=5 (low-E) to leftmost column', () =>
      expect(component.strX(5)).toBe(component.colX(0)))
    it('maps si=3 correctly', () => expect(component.strX(3)).toBe(component.colX(2)))
  })

  describe('fretY', () => {
    it('returns MT for row 0 (nut)', () => expect(component.fretY(0)).toBe(MT))
    it('returns MT + FS for row 1', () => expect(component.fretY(1)).toBe(MT + FS))
    it('is linear with spacing FS', () => expect(component.fretY(2) - component.fretY(1)).toBe(FS))
  })

  describe('cellCY', () => {
    it('returns centre of first row', () => expect(component.cellCY(1)).toBe(MT + 0.5 * FS))
    it('returns centre of last row', () =>
      expect(component.cellCY(FRET_ROWS)).toBe(MT + (FRET_ROWS - 0.5) * FS))
  })

  describe('startFretVal', () => {
    it('returns the form startFret value', () => {
      form.controls.startFret.setValue(5)
      expect(component.startFretVal()).toBe(5)
    })
    it('defaults to 1', () => expect(component.startFretVal()).toBe(1))
  })

  // ── noteRow ───────────────────────────────────────────────────────────────

  describe('noteRow', () => {
    it('returns null for open string', () => {
      component.strings.set([{ type: 'open' }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBeNull()
    })

    it('returns null for muted string', () => {
      component.strings.set([{ type: 'muted' }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBeNull()
    })

    it('returns row 1 for fret at startFret', () => {
      form.controls.startFret.setValue(1)
      component.strings.set([{ type: 'fret', fret: 1 }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBe(1)
    })

    it('returns row 3 for fret startFret+2', () => {
      form.controls.startFret.setValue(1)
      component.strings.set([{ type: 'fret', fret: 3 }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBe(3)
    })

    it('returns null when fret is above the visible window', () => {
      form.controls.startFret.setValue(1)
      component.strings.set([
        { type: 'fret', fret: FRET_ROWS + 1 },
        ...Array(5).fill({ type: 'open' }),
      ])
      expect(component.noteRow(0)).toBeNull()
    })

    it('returns null when fret is below startFret', () => {
      form.controls.startFret.setValue(5)
      component.strings.set([{ type: 'fret', fret: 4 }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBeNull()
    })

    it('shifts correctly when startFret changes', () => {
      form.controls.startFret.setValue(5)
      component.strings.set([{ type: 'fret', fret: 7 }, ...Array(5).fill({ type: 'open' })])
      expect(component.noteRow(0)).toBe(3) // 7 - 5 + 1 = 3
    })
  })

  // ── barreRow ──────────────────────────────────────────────────────────────

  describe('barreRow', () => {
    it('returns null when no barre', () => {
      component.barre.set(null)
      expect(component.barreRow()).toBeNull()
    })

    it('returns row 1 when barre is at startFret', () => {
      form.controls.startFret.setValue(1)
      component.barre.set({ fret: 1, fromString: 6, toString: 1 })
      expect(component.barreRow()).toBe(1)
    })

    it('returns null when barre fret is out of view', () => {
      form.controls.startFret.setValue(1)
      component.barre.set({ fret: 8, fromString: 6, toString: 1 })
      expect(component.barreRow()).toBeNull()
    })
  })

  // ── barreX1 / barreX2 ─────────────────────────────────────────────────────

  describe('barreX1 / barreX2', () => {
    it('returns 0 when no barre', () => {
      component.barre.set(null)
      expect(component.barreX1()).toBe(0)
      expect(component.barreX2()).toBe(0)
    })

    it('full barre (6→1): barreX1 = colX(0), barreX2 = colX(5)', () => {
      component.barre.set({ fret: 1, fromString: 6, toString: 1 })
      expect(component.barreX1()).toBe(component.colX(0))
      expect(component.barreX2()).toBe(component.colX(5))
    })

    it('partial barre (3→1): barreX1 = colX(3), barreX2 = colX(5)', () => {
      component.barre.set({ fret: 2, fromString: 3, toString: 1 })
      expect(component.barreX1()).toBe(component.colX(3))
      expect(component.barreX2()).toBe(component.colX(5))
    })
  })

  // ── toggleHeader ──────────────────────────────────────────────────────────

  describe('toggleHeader', () => {
    it('cycles fret → open', () => {
      component.strings.set([{ type: 'fret', fret: 3 }, ...Array(5).fill({ type: 'open' })])
      component.toggleHeader(0)
      expect(component.strings()[0].type).toBe('open')
    })

    it('cycles open → muted', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleHeader(0)
      expect(component.strings()[0].type).toBe('muted')
    })

    it('cycles muted → open', () => {
      component.strings.set([{ type: 'muted' }, ...Array(5).fill({ type: 'open' })])
      component.toggleHeader(0)
      expect(component.strings()[0].type).toBe('open')
    })

    it('only mutates the target string index', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleHeader(2)
      component
        .strings()
        .forEach((s, i) => (i === 2 ? expect(s.type).toBe('muted') : expect(s.type).toBe('open')))
    })

    it('syncs the form control', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleHeader(0)
      expect(form.controls.strings.value[0].type).toBe('muted')
    })
  })

  // ── toggleFretCell ────────────────────────────────────────────────────────

  describe('toggleFretCell', () => {
    it('sets a note on an open string', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleFretCell(0, 3)
      expect(component.strings()[0]).toEqual({ type: 'fret', fret: 3 })
    })

    it('clears the note when clicking the same fret (toggle off)', () => {
      component.strings.set([{ type: 'fret', fret: 3 }, ...Array(5).fill({ type: 'open' })])
      component.toggleFretCell(0, 3)
      expect(component.strings()[0]).toEqual({ type: 'open' })
    })

    it('moves the note when clicking a different fret', () => {
      component.strings.set([{ type: 'fret', fret: 3 }, ...Array(5).fill({ type: 'open' })])
      component.toggleFretCell(0, 5)
      expect(component.strings()[0]).toEqual({ type: 'fret', fret: 5 })
    })

    it('sets a note on a muted string', () => {
      component.strings.set([{ type: 'muted' }, ...Array(5).fill({ type: 'open' })])
      component.toggleFretCell(0, 2)
      expect(component.strings()[0]).toEqual({ type: 'fret', fret: 2 })
    })

    it('does not affect other strings', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleFretCell(3, 4)
      component
        .strings()
        .forEach((s, i) =>
          i === 3 ? expect(s).toEqual({ type: 'fret', fret: 4 }) : expect(s.type).toBe('open'),
        )
    })

    it('syncs the form control', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleFretCell(1, 2)
      expect(form.controls.strings.value[1]).toEqual({ type: 'fret', fret: 2 })
    })
  })

  // ── setBarreRow ───────────────────────────────────────────────────────────

  describe('setBarreRow', () => {
    it('defaults to full barre (6→1) when no notes are at that fret', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.setBarreRow(3)
      expect(component.barre()).toEqual({ fret: 3, fromString: 6, toString: 1 })
    })

    it('covers all non-muted strings regardless of which fret they are on', () => {
      // Only 2 strings fretted at target fret, but 4 others are open (non-muted).
      // Barre range includes ALL non-muted strings → 6→1.
      const strings: StringState[] = Array(6).fill({ type: 'open' })
      strings[0] = { type: 'fret', fret: 5 }
      strings[2] = { type: 'fret', fret: 5 }
      component.strings.set(strings)
      component.setBarreRow(5)
      expect(component.barre()).toEqual({ fret: 5, fromString: 6, toString: 1 })
    })

    it('handles a single non-muted string (fromString = toString)', () => {
      // si=4 → stringNum=5; all others muted → only string 5 is non-muted
      const strings: StringState[] = Array(6).fill({ type: 'muted' })
      strings[4] = { type: 'fret', fret: 2 }
      component.strings.set(strings)
      component.setBarreRow(2)
      expect(component.barre()).toEqual({ fret: 2, fromString: 5, toString: 5 })
    })

    it('sets the form barre control', () => {
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.setBarreRow(1)
      expect(form.controls.barre.value).toEqual({ fret: 1, fromString: 6, toString: 1 })
    })
  })

  // ── toggleBarre ───────────────────────────────────────────────────────────

  describe('toggleBarre', () => {
    it('sets a barre when none exists', () => {
      component.barre.set(null)
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleBarre(2)
      expect(component.barre()?.fret).toBe(2)
    })

    it('re-computes the barre range when clicking the same fret (does not clear)', () => {
      // Clicking the same fret always re-computes from non-muted strings.
      // Use clearBarre() to remove the barre.
      component.barre.set({ fret: 2, fromString: 6, toString: 1 })
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleBarre(2)
      expect(component.barre()).toEqual({ fret: 2, fromString: 6, toString: 1 })
    })

    it('replaces the barre when clicking a different fret', () => {
      component.barre.set({ fret: 2, fromString: 6, toString: 1 })
      component.strings.set(Array(6).fill({ type: 'open' }))
      component.toggleBarre(4)
      expect(component.barre()?.fret).toBe(4)
    })
  })

  // ── clearBarre ────────────────────────────────────────────────────────────

  describe('clearBarre', () => {
    it('sets barre signal to null', () => {
      component.barre.set({ fret: 3, fromString: 6, toString: 1 })
      component.clearBarre()
      expect(component.barre()).toBeNull()
    })

    it('clears the form barre control', () => {
      form.controls.barre.setValue({ fret: 3, fromString: 6, toString: 1 })
      component.clearBarre()
      expect(form.controls.barre.value).toBeNull()
    })
  })

  // ── ngOnInit (edit-mode prefill) ──────────────────────────────────────────

  describe('ngOnInit', () => {
    it('syncs form strings to the strings signal', () => {
      const strings: StringState[] = [
        { type: 'fret', fret: 2 },
        { type: 'muted' },
        { type: 'open' },
        { type: 'fret', fret: 4 },
        { type: 'open' },
        { type: 'open' },
      ]
      form.controls.strings.setValue(strings)
      component.ngOnInit()
      expect(component.strings()).toEqual(strings)
    })

    it('syncs form barre to the barre signal', () => {
      const barre: BarreData = { fret: 3, fromString: 5, toString: 2 }
      form.controls.barre.setValue(barre)
      component.ngOnInit()
      expect(component.barre()).toEqual(barre)
    })

    it('syncs null barre correctly', () => {
      form.controls.barre.setValue(null)
      component.ngOnInit()
      expect(component.barre()).toBeNull()
    })
  })

  describe('previewFingeringData', () => {
    it('reflects the current strings/barre/startFret signals, fed to the shared ChordDiagramComponent', () => {
      const strings: StringState[] = [
        { type: 'fret', fret: 2 },
        { type: 'muted' },
        { type: 'open' },
        { type: 'fret', fret: 4 },
        { type: 'open' },
        { type: 'open' },
      ]
      const barre: BarreData = { fret: 2, fromString: 4, toString: 2 }
      form.controls.strings.setValue(strings)
      form.controls.barre.setValue(barre)
      form.controls.startFret.setValue(2)
      component.ngOnInit()

      expect(component.previewFingeringData()).toEqual({
        version: 1,
        startFret: 2,
        strings,
        barre,
      })
    })

    it('updates reactively when a string is toggled', () => {
      component.toggleFretCell(0, 3)
      expect(component.previewFingeringData().strings[0]).toEqual({ type: 'fret', fret: 3 })
    })
  })
})
