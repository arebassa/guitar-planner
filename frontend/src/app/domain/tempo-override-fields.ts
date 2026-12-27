import type { OverrideField } from './config-overrides'

const number = (name: string, label: string, min = 1, initial = 4): OverrideField => ({
  name,
  label: `overrides.${label}`,
  kind: 'number',
  min,
  initial,
})

const advanceMode: OverrideField = {
  name: 'advanceMode',
  label: 'overrides.advance_mode',
  kind: 'choice',
  options: [
    { value: 'bpm', label: 'overrides.advance.bpm' },
    { value: 'manual', label: 'overrides.advance.manual' },
  ],
}

const beatsPerChord = number('beatsPerChord', 'beats_per_chord')

export const CHORD_CHANGES_OVERRIDE_FIELDS = [
  beatsPerChord,
  number('sequenceLength', 'sequence_length', 1, 8),
]
export const CHORD_PROGRESSION_OVERRIDE_FIELDS = [beatsPerChord]
export const CHORD_DRILL_OVERRIDE_FIELDS = [
  advanceMode,
  beatsPerChord,
  number('sequenceLength', 'sequence_length', 2, 8),
]
export const CAGED_OVERRIDE_FIELDS = [advanceMode, number('beatsPerShape', 'beats_per_shape')]
export const SIGHT_READING_OVERRIDE_FIELDS = [number('barCount', 'bar_count', 1, 8)]
