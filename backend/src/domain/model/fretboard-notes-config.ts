import { CHROMATIC_NOTES } from './fretboard-drill.entity.js'
import { presetReference } from './fretboard-presets.js'
import { noteFilterField, visibleFretsField, zoneField } from './fretboard-zone.js'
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
    questionMode: oneOf(
      ['recognition', 'location', 'locate_all'],
      'recognition (default): name the note of a shown position. location: find a given note on a given string; any position of the zone with that note on that string is right. locate_all: find every position of the zone with a given note.',
    ),
    checkMode: oneOf(
      ['on_confirm', 'immediate'],
      'Only locate_all: correct the chosen positions when the student confirms (default), or each one as it is chosen.',
    ),
    zonePresetId: presetReference('zone', 'A zone preset, instead of zone.'),
    zone: zoneField,
    noteFilter: noteFilterField,
    visibleFrets: visibleFretsField,
    practicePresetId: presetReference(
      'practice',
      'A set of timer, noteCount, endCondition and onTimeUp; fields stated next to it win.',
    ),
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
    onWrongAnswer: oneOf(['auto_advance', 'manual_advance', 'block_until_correct']),
    endCondition: oneOf(
      ['time', 'count', 'first', 'free'],
      'What ends the exercise: the prescribed time, noteCount questions, whichever comes first, or only the student. Without it, noteCount ends it and time does not.',
    ),
    onTimeUp: oneOf(
      ['continue', 'stop'],
      'Only with endCondition time or first; stop by default. A practice without prescribed duration never runs out of time.',
    ),
  },
  statedConflict: ({ endCondition, onTimeUp }) =>
    onTimeUp !== undefined && (endCondition === 'count' || endCondition === 'free')
      ? `onTimeUp does not apply to endCondition ${endCondition}`
      : null,
  prune: (config) => {
    if (config['endCondition'] === 'count' || config['endCondition'] === 'free') {
      delete config['onTimeUp']
    }
  },
  conflict: ({ zone, fretFrom, fretTo, noteCount, endCondition, onTimeUp }) => {
    // A zone may come down to a single fret.
    if (!zone && (fretTo as number) <= (fretFrom as number)) {
      return 'fretTo must be greater than fretFrom'
    }
    if (onTimeUp !== undefined && endCondition === undefined) {
      return 'onTimeUp needs endCondition time or first'
    }
    if ((endCondition === 'count' || endCondition === 'first') && noteCount === null) {
      return `endCondition ${endCondition} needs a question limit (noteCount)`
    }
    return null
  },
}
