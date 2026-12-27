import { CHROMATIC_NOTES } from './fretboard-drill.entity.js'
import {
  integer,
  limit,
  modes,
  oneOf,
  subsetOf,
  type OverridableConfig,
} from './overridable-config.js'

export const FRETBOARD_NOTES_CONFIG: OverridableConfig = {
  fields: {
    fretFrom: integer(0, 22),
    fretTo: integer(0, 22),
    strings: subsetOf([1, 2, 3, 4, 5, 6]),
    allowedNotes: subsetOf(CHROMATIC_NOTES),
    noteCount: limit('Questions before the exercise ends; null = no limit'),
    timer: modes({
      free: null,
      countdown: { name: 'seconds', min: 1 },
      beat_pulse: { name: 'bpm', min: 20, max: 400 },
    }),
    answerMode: modes({
      pool_only: null,
      all_chromatic: null,
      multiple_choice: { name: 'choiceCount', min: 2, max: 12 },
    }),
    onWrongAnswer: oneOf('auto_advance', 'manual_advance', 'block_until_correct'),
  },
  conflict: ({ fretFrom, fretTo }) =>
    (fretTo as number) > (fretFrom as number) ? null : 'fretTo must be greater than fretFrom',
}
