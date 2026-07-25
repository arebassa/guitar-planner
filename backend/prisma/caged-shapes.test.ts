import { describe, it, expect } from 'vitest'
import {
  CAGED_MAJOR_TEMPLATES,
  CAGED_MINOR_TEMPLATES,
  ROOT_SEMITONES,
  cagedShapeLabel,
  ordinal,
  transposeCagedShape,
} from './caged-shapes.js'

describe('transposeCagedShape — regression against the original hand-authored G data', () => {
  // Fret/barre positions must reproduce ADR-0054's originally hand-verified
  // values for chord G exactly. startFret deliberately differs for G-shape
  // and A-shape (padding inconsistency fixed by ADR-0056 — see
  // fixCagedShapeStartFretPadding in seed.ts).
  const target = ROOT_SEMITONES.G

  it('G-shape at its own root: open position, no barre', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.G, target)
    expect(result.offset).toBe(0)
    expect(result.barre).toBeNull()
    expect(result.startFret).toBe(2)
    expect(result.strings).toEqual([
      { type: 'fret', fret: 3 }, // e
      { type: 'open' }, // B
      { type: 'open' }, // G
      { type: 'open' }, // D
      { type: 'fret', fret: 2 }, // A
      { type: 'fret', fret: 3 }, // low E
    ])
  })

  it('E-shape barred at fret 3', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.E, target)
    expect(result.offset).toBe(3)
    expect(result.barre).toEqual({ fret: 3, fromString: 6, toString: 1 })
    expect(result.startFret).toBe(3)
    expect(result.strings).toEqual([
      { type: 'fret', fret: 3 },
      { type: 'fret', fret: 3 },
      { type: 'fret', fret: 4 },
      { type: 'fret', fret: 5 },
      { type: 'fret', fret: 5 },
      { type: 'fret', fret: 3 },
    ])
  })

  it('D-shape at fret 5, no barre', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.D, target)
    expect(result.offset).toBe(5)
    expect(result.barre).toBeNull()
    expect(result.startFret).toBe(5)
    expect(result.strings).toEqual([
      { type: 'fret', fret: 7 },
      { type: 'fret', fret: 8 },
      { type: 'fret', fret: 7 },
      { type: 'fret', fret: 5 },
      { type: 'muted' },
      { type: 'muted' },
    ])
  })

  it('C-shape at fret 7, no barre', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.C, target)
    expect(result.offset).toBe(7)
    expect(result.barre).toBeNull()
    expect(result.startFret).toBe(7)
    expect(result.strings).toEqual([
      { type: 'fret', fret: 7 },
      { type: 'fret', fret: 8 },
      { type: 'fret', fret: 7 },
      { type: 'fret', fret: 9 },
      { type: 'fret', fret: 10 },
      { type: 'muted' },
    ])
  })

  it('A-shape barred at fret 10', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.A, target)
    expect(result.offset).toBe(10)
    expect(result.barre).toEqual({ fret: 10, fromString: 5, toString: 1 })
    expect(result.startFret).toBe(10)
    expect(result.strings).toEqual([
      { type: 'fret', fret: 10 },
      { type: 'fret', fret: 12 },
      { type: 'fret', fret: 12 },
      { type: 'fret', fret: 12 },
      { type: 'fret', fret: 10 },
      { type: 'muted' },
    ])
  })
})

describe('transposeCagedShape — open-position (offset 0) barre shapes', () => {
  it('E-shape at its own root (E) is the plain open E chord, no barre', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.E, ROOT_SEMITONES.E)
    expect(result.offset).toBe(0)
    expect(result.barre).toBeNull()
    expect(result.strings).toEqual([
      { type: 'open' },
      { type: 'open' },
      { type: 'fret', fret: 1 },
      { type: 'fret', fret: 2 },
      { type: 'fret', fret: 2 },
      { type: 'open' },
    ])
  })

  it('A-shape at its own root (A) is the plain open A chord, no barre', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.A, ROOT_SEMITONES.A)
    expect(result.offset).toBe(0)
    expect(result.barre).toBeNull()
    expect(result.strings).toEqual([
      { type: 'open' },
      { type: 'fret', fret: 2 },
      { type: 'fret', fret: 2 },
      { type: 'fret', fret: 2 },
      { type: 'open' },
      { type: 'muted' },
    ])
  })
})

describe('transposeCagedShape — known real-world barre chords (major)', () => {
  it('F major via E-shape at fret 1 (standard barre chord)', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.E, ROOT_SEMITONES.F)
    expect(result.offset).toBe(1)
    expect(result.barre).toEqual({ fret: 1, fromString: 6, toString: 1 })
    expect(result.strings).toEqual([
      { type: 'fret', fret: 1 }, // e
      { type: 'fret', fret: 1 }, // B
      { type: 'fret', fret: 2 }, // G
      { type: 'fret', fret: 3 }, // D
      { type: 'fret', fret: 3 }, // A
      { type: 'fret', fret: 1 }, // low E
    ])
  })

  it('B major via A-shape at fret 2 (standard barre chord)', () => {
    const result = transposeCagedShape(CAGED_MAJOR_TEMPLATES.A, ROOT_SEMITONES.B)
    expect(result.offset).toBe(2)
    expect(result.barre).toEqual({ fret: 2, fromString: 5, toString: 1 })
    expect(result.strings).toEqual([
      { type: 'fret', fret: 2 }, // e
      { type: 'fret', fret: 4 }, // B
      { type: 'fret', fret: 4 }, // G
      { type: 'fret', fret: 4 }, // D
      { type: 'fret', fret: 2 }, // A
      { type: 'muted' }, // low E
    ])
  })
})

describe('transposeCagedShape — minor shapes', () => {
  it('Em-shape and Am-shape are the plain standard open chords at offset 0', () => {
    const em = transposeCagedShape(CAGED_MINOR_TEMPLATES.E, ROOT_SEMITONES.E)
    expect(em.barre).toBeNull()
    expect(em.strings).toEqual([
      { type: 'open' },
      { type: 'open' },
      { type: 'open' },
      { type: 'fret', fret: 2 },
      { type: 'fret', fret: 2 },
      { type: 'open' },
    ])

    const am = transposeCagedShape(CAGED_MINOR_TEMPLATES.A, ROOT_SEMITONES.A)
    expect(am.barre).toBeNull()
    expect(am.strings).toEqual([
      { type: 'open' },
      { type: 'fret', fret: 1 },
      { type: 'fret', fret: 2 },
      { type: 'fret', fret: 2 },
      { type: 'open' },
      { type: 'muted' },
    ])
  })

  it('Gm via Em-shape barred at fret 3 (standard minor barre chord)', () => {
    const result = transposeCagedShape(CAGED_MINOR_TEMPLATES.E, ROOT_SEMITONES.G)
    expect(result.offset).toBe(3)
    expect(result.barre).toEqual({ fret: 3, fromString: 6, toString: 1 })
    expect(result.strings).toEqual([
      { type: 'fret', fret: 3 },
      { type: 'fret', fret: 3 },
      { type: 'fret', fret: 3 },
      { type: 'fret', fret: 5 },
      { type: 'fret', fret: 5 },
      { type: 'fret', fret: 3 },
    ])
  })

  it('Gm via its own G-shape (non-standard, derived): 3rd flattened, unflattenable open 3rd muted', () => {
    const result = transposeCagedShape(CAGED_MINOR_TEMPLATES.G, ROOT_SEMITONES.G)
    expect(result.offset).toBe(0)
    expect(result.barre).toBeNull()
    expect(result.strings).toEqual([
      { type: 'fret', fret: 3 }, // e (root, unchanged from major)
      { type: 'muted' }, // B (was open 3rd in major — can't flatten)
      { type: 'open' }, // G (root, unchanged)
      { type: 'open' }, // D (5th, unchanged)
      { type: 'fret', fret: 1 }, // A (3rd, flattened from major's fret 2)
      { type: 'fret', fret: 3 }, // low E (root, unchanged)
    ])
  })

  it('Cm via its own C-shape (non-standard, derived): 3rd flattened, unflattenable open 3rd muted', () => {
    const result = transposeCagedShape(CAGED_MINOR_TEMPLATES.C, ROOT_SEMITONES.C)
    expect(result.offset).toBe(0)
    expect(result.barre).toBeNull()
    expect(result.strings).toEqual([
      { type: 'muted' }, // e (was open 3rd in major — can't flatten)
      { type: 'fret', fret: 1 }, // B (root, unchanged)
      { type: 'open' }, // G (5th, unchanged)
      { type: 'fret', fret: 1 }, // D (3rd, flattened from major's fret 2)
      { type: 'fret', fret: 3 }, // A (root, unchanged)
      { type: 'muted' }, // low E
    ])
  })
})

describe('transposeCagedShape — startFret', () => {
  it('is always the lowest fretted position, never padded', () => {
    for (const templates of [CAGED_MAJOR_TEMPLATES, CAGED_MINOR_TEMPLATES]) {
      for (const template of Object.values(templates)) {
        for (let target = 0; target < 12; target++) {
          const result = transposeCagedShape(template, target)
          const frettedFrets = result.strings
            .filter((s): s is { type: 'fret'; fret: number } => s.type === 'fret')
            .map((s) => s.fret)
          if (frettedFrets.length === 0) continue
          expect(result.startFret).toBe(Math.max(1, Math.min(...frettedFrets)))
        }
      }
    }
  })
})

describe('ordinal', () => {
  it('apocopates 1 and 3, uses º for everything else', () => {
    expect(ordinal(1)).toBe('1er')
    expect(ordinal(3)).toBe('3er')
    expect(ordinal(2)).toBe('2º')
    expect(ordinal(5)).toBe('5º')
    expect(ordinal(10)).toBe('10º')
  })
})

describe('cagedShapeLabel', () => {
  it('reproduces the original G-data label wording exactly', () => {
    expect(cagedShapeLabel('G', 0, false)).toBe('Forma G (posición abierta)')
    expect(cagedShapeLabel('E', 3, true)).toBe('Forma E (cejilla 3er traste)')
    expect(cagedShapeLabel('D', 5, false)).toBe('Forma D (5º traste)')
    expect(cagedShapeLabel('C', 7, false)).toBe('Forma C (7º traste)')
    expect(cagedShapeLabel('A', 10, true)).toBe('Forma A (cejilla 10º traste)')
  })
})
