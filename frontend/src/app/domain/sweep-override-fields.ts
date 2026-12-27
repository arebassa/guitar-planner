import type { OverrideField } from './config-overrides'
import { FRETBOARD_NOTES_OVERRIDE_FIELDS } from './fretboard-notes-override-fields'

const shared = (name: string): OverrideField =>
  FRETBOARD_NOTES_OVERRIDE_FIELDS.find((f) => f.name === name)!
const timer = shared('timer') as Extract<OverrideField, { options: unknown }>

export const SWEEP_OVERRIDE_FIELDS: OverrideField[] = [
  shared('noteCount'),
  { ...timer, options: timer.options.filter((o) => o.value !== 'beat_pulse') },
  shared('fretFrom'),
  shared('fretTo'),
  shared('strings'),
  shared('allowedNotes'),
]
