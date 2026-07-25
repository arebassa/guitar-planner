// ─── CAGED shape generation (ADR-0056) ──────────────────────────────────────────
//
// The 5 CAGED shapes (C, A, G, E, D) are generated algorithmically for every
// plain major/minor chord (roots A–G) rather than hand-authored per chord:
// each shape is defined once as a "natural"/open-position template with its
// own root note, and transposeCagedShape() shifts that template by the
// semitone distance from the shape's natural root to the target chord's
// root — the same CAGED formula previously derived by hand for chord G only
// (ADR-0054's follow-up). `strings` is ordered index 0=high e … index
// 5=low E, matching chord-fingering-editor.component.ts's model.
//
// Pulled out of seed.ts into its own side-effect-free module so it can be
// unit tested directly — importing seed.ts itself runs the whole seeding
// script (it connects to Postgres and calls main() at module load).
export type CagedShapeLetter = 'C' | 'A' | 'G' | 'E' | 'D'
export type CagedStringState = { type: 'fret'; fret: number } | { type: 'open' } | { type: 'muted' }

export interface CagedShapeTemplate {
  naturalRootSemitone: number
  // Natural/home-position fingering (offset 0). index 0=high e … index 5=low E.
  strings: CagedStringState[]
  // Which strings a barre spans when this shape is moved off its home
  // position. null for shapes that are never played as a barre chord (C, G,
  // D) — those stay individually fingered at any fret.
  barreStrings: { fromString: number; toString: number } | null
}

export const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']

// C=0 chromatic convention, naturals only (the CAGED chord set is scoped to
// the 7 natural roots — see ADR-0056).
export const ROOT_SEMITONES: Record<string, number> = { A: 9, B: 11, C: 0, D: 2, E: 4, F: 5, G: 7 }

export const CAGED_MAJOR_TEMPLATES: Record<CagedShapeLetter, CagedShapeTemplate> = {
  C: {
    // Open C major: X32010
    naturalRootSemitone: ROOT_SEMITONES.C,
    strings: [
      { type: 'open' }, // e
      { type: 'fret', fret: 1 }, // B
      { type: 'open' }, // G
      { type: 'fret', fret: 2 }, // D
      { type: 'fret', fret: 3 }, // A
      { type: 'muted' }, // low E
    ],
    barreStrings: null,
  },
  A: {
    // Open A major: X02220
    naturalRootSemitone: ROOT_SEMITONES.A,
    strings: [
      { type: 'open' }, // e
      { type: 'fret', fret: 2 }, // B
      { type: 'fret', fret: 2 }, // G
      { type: 'fret', fret: 2 }, // D
      { type: 'open' }, // A
      { type: 'muted' }, // low E
    ],
    barreStrings: { fromString: 5, toString: 1 },
  },
  G: {
    // Open G major: 320003
    naturalRootSemitone: ROOT_SEMITONES.G,
    strings: [
      { type: 'fret', fret: 3 }, // e
      { type: 'open' }, // B
      { type: 'open' }, // G
      { type: 'open' }, // D
      { type: 'fret', fret: 2 }, // A
      { type: 'fret', fret: 3 }, // low E
    ],
    barreStrings: null,
  },
  E: {
    // Open E major: 022100
    naturalRootSemitone: ROOT_SEMITONES.E,
    strings: [
      { type: 'open' }, // e
      { type: 'open' }, // B
      { type: 'fret', fret: 1 }, // G
      { type: 'fret', fret: 2 }, // D
      { type: 'fret', fret: 2 }, // A
      { type: 'open' }, // low E
    ],
    barreStrings: { fromString: 6, toString: 1 },
  },
  D: {
    // Open D major: XX0232
    naturalRootSemitone: ROOT_SEMITONES.D,
    strings: [
      { type: 'fret', fret: 2 }, // e
      { type: 'fret', fret: 3 }, // B
      { type: 'fret', fret: 2 }, // G
      { type: 'open' }, // D
      { type: 'muted' }, // A
      { type: 'muted' }, // low E
    ],
    barreStrings: null,
  },
}

export const CAGED_MINOR_TEMPLATES: Record<CagedShapeLetter, CagedShapeTemplate> = {
  // Not a standard open-position shape — there's no commonly-taught open
  // "Cm" chord the way there is for Am/Em/Dm. Derived from the major
  // C-shape by flattening the 3rd (D string 2→1); the 3rd's other
  // occurrence (high e, open) can't be flattened without a negative fret,
  // so that string is muted instead. See CONTEXT.md's CAGED Shape entry.
  C: {
    naturalRootSemitone: ROOT_SEMITONES.C,
    strings: [
      { type: 'muted' }, // e (was open 3rd)
      { type: 'fret', fret: 1 }, // B (root)
      { type: 'open' }, // G (5th)
      { type: 'fret', fret: 1 }, // D (3rd, flattened from 2)
      { type: 'fret', fret: 3 }, // A (root)
      { type: 'muted' }, // low E
    ],
    barreStrings: null,
  },
  A: {
    // Open A minor: X02210
    naturalRootSemitone: ROOT_SEMITONES.A,
    strings: [
      { type: 'open' }, // e
      { type: 'fret', fret: 1 }, // B
      { type: 'fret', fret: 2 }, // G
      { type: 'fret', fret: 2 }, // D
      { type: 'open' }, // A
      { type: 'muted' }, // low E
    ],
    barreStrings: { fromString: 5, toString: 1 },
  },
  // Not a standard open-position shape, same reasoning as the C-shape minor
  // above — derived from the major G-shape by flattening the 3rd (A string
  // 2→1); the 3rd's other occurrence (B string, open) is muted instead of
  // flattened.
  G: {
    naturalRootSemitone: ROOT_SEMITONES.G,
    strings: [
      { type: 'fret', fret: 3 }, // e (root)
      { type: 'muted' }, // B (was open 3rd)
      { type: 'open' }, // G (root)
      { type: 'open' }, // D (5th)
      { type: 'fret', fret: 1 }, // A (3rd, flattened from 2)
      { type: 'fret', fret: 3 }, // low E (root)
    ],
    barreStrings: null,
  },
  E: {
    // Open E minor: 022000
    naturalRootSemitone: ROOT_SEMITONES.E,
    strings: [
      { type: 'open' }, // e
      { type: 'open' }, // B
      { type: 'open' }, // G
      { type: 'fret', fret: 2 }, // D
      { type: 'fret', fret: 2 }, // A
      { type: 'open' }, // low E
    ],
    barreStrings: { fromString: 6, toString: 1 },
  },
  D: {
    // Open D minor: XX0231
    naturalRootSemitone: ROOT_SEMITONES.D,
    strings: [
      { type: 'fret', fret: 1 }, // e
      { type: 'fret', fret: 3 }, // B
      { type: 'fret', fret: 2 }, // G
      { type: 'open' }, // D
      { type: 'muted' }, // A
      { type: 'muted' }, // low E
    ],
    barreStrings: null,
  },
}

export interface TransposedCagedShape {
  strings: CagedStringState[]
  barre: { fret: number; fromString: number; toString: number } | null
  startFret: number
  offset: number
}

// Shifts a shape template by the semitone distance from its own natural root
// to targetRootSemitone. Open strings become fretted at the offset (unless
// offset is 0, the shape's own home position); muted strings stay muted.
// startFret is always the lowest fretted position (no artificial padding
// row) — see CONTEXT.md's CAGED Shape entry / ADR-0056 for why this
// deliberately differs from some of the original hand-authored G data.
export function transposeCagedShape(
  template: CagedShapeTemplate,
  targetRootSemitone: number,
): TransposedCagedShape {
  const offset = (targetRootSemitone - template.naturalRootSemitone + 12) % 12

  const strings: CagedStringState[] = template.strings.map((s) => {
    if (s.type === 'muted') return s
    if (s.type === 'open') return offset === 0 ? s : { type: 'fret', fret: offset }
    return { type: 'fret', fret: s.fret + offset }
  })

  const barre =
    template.barreStrings && offset > 0
      ? {
          fret: offset,
          fromString: template.barreStrings.fromString,
          toString: template.barreStrings.toString,
        }
      : null

  const frettedFrets = strings
    .filter((s): s is { type: 'fret'; fret: number } => s.type === 'fret')
    .map((s) => s.fret)
  const startFret = frettedFrets.length ? Math.max(1, Math.min(...frettedFrets)) : 1

  return { strings, barre, startFret, offset }
}

export function ordinal(n: number): string {
  if (n === 1) return '1er'
  if (n === 3) return '3er'
  return `${n}º`
}

export function cagedShapeLabel(
  shape: CagedShapeLetter,
  offset: number,
  hasBarre: boolean,
): string {
  if (offset === 0) return `Forma ${shape} (posición abierta)`
  return hasBarre
    ? `Forma ${shape} (cejilla ${ordinal(offset)} traste)`
    : `Forma ${shape} (${ordinal(offset)} traste)`
}
