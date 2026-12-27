import { CHROMATIC_NOTES } from './fretboard-drill.entity.js'
import { TRIAD_INVERSIONS, TRIAD_QUALITIES, TRIAD_STRING_SETS } from './triad-shape.entity.js'
import { integer, modes, subsetOf, type OverridableConfig } from './overridable-config.js'

export const TRIAD_SHAPES_CONFIG: OverridableConfig = {
  fields: {
    roots: subsetOf(CHROMATIC_NOTES),
    qualities: subsetOf(TRIAD_QUALITIES),
    stringSets: subsetOf(TRIAD_STRING_SETS),
    inversions: subsetOf(TRIAD_INVERSIONS),
    fretFrom: integer(0, 22),
    fretTo: integer(0, 22),
    sequenceLength: integer(2),
    timer: modes({ free: null, countdown: { name: 'seconds', min: 1 }, metronome: null }),
    beatsPerShape: integer(1),
  },
  conflict: ({ fretFrom, fretTo }) =>
    (fretTo as number) > (fretFrom as number) ? null : 'fretTo must be greater than fretFrom',
}
