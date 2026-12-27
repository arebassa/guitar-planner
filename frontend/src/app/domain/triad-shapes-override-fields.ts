import type { OverrideField } from './config-overrides'
import { CHROMATIC_NOTES } from './fretboard-drill'

const F = 'library.fretboard_drill.field'
const E = 'exercise.fretboard_notes'

const chips = (...values: string[]) => values.map((value) => ({ value, label: value }))

export const TRIAD_SHAPES_OVERRIDE_FIELDS: OverrideField[] = [
  {
    name: 'timer',
    label: `${F}.timer_mode`,
    kind: 'mode',
    options: [
      { value: 'free', label: `${E}.timer_free` },
      {
        value: 'countdown',
        label: `${E}.timer_countdown`,
        setting: { name: 'seconds', label: `${E}.seconds`, min: 1, max: 3600, initial: 30 },
      },
      { value: 'metronome', label: 'overrides.metronome' },
    ],
  },
  {
    name: 'beatsPerShape',
    label: 'overrides.beats_per_shape',
    kind: 'number',
    min: 1,
    initial: 4,
  },
  {
    name: 'sequenceLength',
    label: 'overrides.sequence_length',
    kind: 'number',
    min: 2,
    initial: 8,
  },
  { name: 'roots', label: 'overrides.roots', kind: 'multi', options: chips(...CHROMATIC_NOTES) },
  {
    name: 'qualities',
    label: 'overrides.qualities',
    kind: 'multi',
    options: chips('major', 'minor', 'diminished', 'augmented'),
  },
  {
    name: 'stringSets',
    label: 'overrides.string_sets',
    kind: 'multi',
    options: chips('6-5-4', '5-4-3', '4-3-2', '3-2-1'),
  },
  {
    name: 'inversions',
    label: 'overrides.inversions',
    kind: 'multi',
    options: chips('root', 'first', 'second'),
  },
  { name: 'fretFrom', label: `${F}.fret_from`, kind: 'number', min: 0, max: 22, initial: 0 },
  { name: 'fretTo', label: `${F}.fret_to`, kind: 'number', min: 0, max: 22, initial: 12 },
]
