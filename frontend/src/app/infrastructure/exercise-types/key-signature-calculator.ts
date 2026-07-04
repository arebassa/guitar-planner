const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

const MAJOR = [0, 2, 4, 5, 7, 9, 11].join(',')
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10].join(',')

/**
 * Derives a VexFlow key-signature string from a scale root + its ScaleType
 * intervals. Returns a major key (e.g. 'G') for major scales, a minor key
 * (e.g. 'Am') for natural-minor scales, or null for any other scale (pentatonic,
 * modes, …) — in which case the caller renders explicit accidentals with no key
 * signature. VexFlow accepts these keys in `Stave.addKeySignature` and
 * `Accidental.applyAccidentals`.
 */
export function calculateKeySignature(root: string, intervals: number[]): string | null {
  if (!CHROMATIC.includes(root)) return null
  const shape = [...intervals].sort((a, b) => a - b).join(',')
  if (shape === MAJOR) return root
  if (shape === NATURAL_MINOR) return `${root}m`
  return null
}

export { CHROMATIC as CHROMATIC_NOTES }
