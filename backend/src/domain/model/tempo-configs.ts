import { integer, oneOf, type OverridableConfig } from './overridable-config.js'

const beatsPerChord = integer(1)
const advanceMode = oneOf(['bpm', 'manual'])

export const CHORD_CHANGES_CONFIG: OverridableConfig = {
  fields: { beatsPerChord, sequenceLength: integer(1) },
}

export const CHORD_PROGRESSION_CONFIG: OverridableConfig = { fields: { beatsPerChord } }

/** `degree_changes` and `triad_changes` drills share their tempo settings. */
export const CHORD_DRILL_CONFIG: OverridableConfig = {
  fields: { advanceMode, beatsPerChord, sequenceLength: integer(2) },
}

/** Nothing to override: the drill is only frozen into the Practice. */
export const SPIDERWALK_CONFIG: OverridableConfig = { fields: {} }

export const CAGED_CONFIG: OverridableConfig = {
  fields: { advanceMode, beatsPerShape: integer(1) },
}

export const SIGHT_READING_CONFIG: OverridableConfig = { fields: { barCount: integer(1) } }
