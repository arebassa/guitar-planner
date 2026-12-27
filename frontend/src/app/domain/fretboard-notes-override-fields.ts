import type { OverrideField } from './config-overrides'
import { CHROMATIC_NOTES } from './fretboard-drill'

const F = 'library.fretboard_drill.field'
const E = 'exercise.fretboard_notes'

export const FRETBOARD_NOTES_OVERRIDE_FIELDS: OverrideField[] = [
  {
    name: 'questionMode',
    label: 'overrides.question_mode',
    unset: 'overrides.question.recognition',
    kind: 'choice',
    options: ['recognition', 'location', 'locate_all'].map((value) => ({
      value,
      label: `overrides.question.${value}`,
    })),
  },
  {
    name: 'checkMode',
    label: 'overrides.check_mode',
    unset: 'overrides.check.on_confirm',
    kind: 'choice',
    options: ['on_confirm', 'immediate'].map((value) => ({
      value,
      label: `overrides.check.${value}`,
    })),
  },
  {
    name: 'endCondition',
    label: 'overrides.end_condition',
    unset: 'overrides.end.default',
    kind: 'choice',
    options: ['time', 'count', 'first', 'free'].map((value) => ({
      value,
      label: `overrides.end.${value}`,
    })),
  },
  {
    name: 'onTimeUp',
    label: 'overrides.on_time_up',
    unset: 'overrides.time_up.stop',
    kind: 'choice',
    options: ['stop', 'continue'].map((value) => ({
      value,
      label: `overrides.time_up.${value}`,
    })),
  },
  { name: 'noteCount', label: `${F}.note_count`, kind: 'limit', min: 1, initial: 30 },
  {
    name: 'timer',
    label: `${F}.timer_mode`,
    kind: 'mode',
    options: [
      { value: 'free', label: `${E}.timer_free` },
      {
        value: 'countdown',
        label: `${E}.timer_countdown`,
        setting: { name: 'seconds', label: `${E}.seconds`, min: 1, max: 3600, initial: 60 },
      },
      {
        value: 'beat_pulse',
        label: `${E}.timer_beat_pulse`,
        setting: { name: 'bpm', label: `${F}.beat_pulse_bpm`, min: 20, max: 400, initial: 80 },
      },
    ],
  },
  {
    name: 'answerMode',
    label: `${F}.answer_mode`,
    kind: 'mode',
    options: [
      { value: 'pool_only', label: `${E}.answer_pool_only` },
      { value: 'all_chromatic', label: `${E}.answer_all_chromatic` },
      {
        value: 'multiple_choice',
        label: `${E}.answer_multiple_choice`,
        setting: { name: 'choiceCount', label: `${F}.choice_count`, min: 2, max: 12, initial: 4 },
      },
    ],
  },
  {
    name: 'onWrongAnswer',
    label: `${F}.on_wrong_answer`,
    kind: 'choice',
    options: [
      { value: 'auto_advance', label: `${E}.wrong_auto_advance` },
      { value: 'manual_advance', label: `${E}.wrong_manual_advance` },
      { value: 'block_until_correct', label: `${E}.wrong_block` },
    ],
  },
  { name: 'fretFrom', label: `${F}.fret_from`, kind: 'number', min: 0, max: 22, initial: 0 },
  { name: 'fretTo', label: `${F}.fret_to`, kind: 'number', min: 0, max: 22, initial: 12 },
  {
    name: 'strings',
    label: `${F}.strings`,
    kind: 'multi',
    options: [1, 2, 3, 4, 5, 6].map((value) => ({ value, label: String(value) })),
  },
  {
    name: 'allowedNotes',
    label: `${F}.allowed_notes`,
    kind: 'multi',
    options: CHROMATIC_NOTES.map((value) => ({ value, label: value })),
  },
]
