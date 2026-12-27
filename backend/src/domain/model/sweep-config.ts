import { CHROMATIC_NOTES } from './fretboard-drill.entity.js'
import { integer, limit, modes, subsetOf, type OverridableConfig } from './overridable-config.js'

export const FRETBOARD_SWEEP_CONFIG: OverridableConfig = {
  fields: {
    fretFrom: integer(0, 22),
    fretTo: integer(0, 22),
    strings: subsetOf([1, 2, 3, 4, 5, 6]),
    allowedNotes: subsetOf(CHROMATIC_NOTES),
    noteCount: limit('Notes before the exercise ends; null = open session'),
    timer: modes({ free: null, countdown: { name: 'seconds', min: 1 } }),
  },
  conflict: ({ fretFrom, fretTo }) =>
    (fretTo as number) > (fretFrom as number) ? null : 'fretTo must be greater than fretFrom',
}
