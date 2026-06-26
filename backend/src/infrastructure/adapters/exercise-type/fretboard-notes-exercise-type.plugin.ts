import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

const CHROMATIC_NOTES = new Set(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])

const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class FretboardNotesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FRETBOARD_NOTES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('fretboard_notes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('fretboard_notes payload version must be 1')
    }

    const fretFrom = p['fretFrom']
    const fretTo = p['fretTo']

    if (
      typeof fretFrom !== 'number' ||
      !Number.isInteger(fretFrom) ||
      fretFrom < 0 ||
      fretFrom > 22
    ) {
      fail('fretFrom must be an integer between 0 and 22')
    }
    if (typeof fretTo !== 'number' || !Number.isInteger(fretTo) || fretTo < 0 || fretTo > 22) {
      fail('fretTo must be an integer between 0 and 22')
    }
    if (fretFrom >= fretTo) {
      fail('fretTo must be greater than fretFrom')
    }

    const strings = p['strings']
    if (!Array.isArray(strings) || strings.length === 0) {
      fail('strings must be a non-empty array')
    }
    for (const s of strings as unknown[]) {
      if (typeof s !== 'number' || !Number.isInteger(s) || s < 1 || s > 6) {
        fail('each string value must be an integer between 1 and 6')
      }
    }

    const allowedNotes = p['allowedNotes']
    if (!Array.isArray(allowedNotes) || allowedNotes.length === 0) {
      fail('allowedNotes must be a non-empty array')
    }
    for (const n of allowedNotes as unknown[]) {
      if (typeof n !== 'string' || !CHROMATIC_NOTES.has(n)) {
        fail(
          `allowedNotes contains invalid note: "${String(n)}". Must be one of: ${[...CHROMATIC_NOTES].join(', ')}`,
        )
      }
    }

    const noteCount = p['noteCount']
    if (noteCount !== null) {
      if (typeof noteCount !== 'number' || !Number.isInteger(noteCount) || noteCount < 1) {
        fail('noteCount must be a positive integer or null')
      }
    }

    const timer = p['timer']
    if (typeof timer !== 'object' || timer === null) {
      fail('timer must be an object')
    }
    const t = timer as Record<string, unknown>
    const timerMode = t['mode']
    if (timerMode !== 'free' && timerMode !== 'countdown' && timerMode !== 'metronome') {
      fail('timer.mode must be "free", "countdown", or "metronome"')
    }
    if (timerMode === 'countdown') {
      const seconds = t['seconds']
      if (typeof seconds !== 'number' || seconds <= 0) {
        fail('timer.seconds must be a positive number for countdown mode')
      }
    }
    if (timerMode === 'metronome') {
      const bpm = t['bpm']
      if (typeof bpm !== 'number' || bpm <= 0) {
        fail('timer.bpm must be a positive number for metronome mode')
      }
    }

    const answerMode = p['answerMode']
    if (typeof answerMode !== 'object' || answerMode === null) {
      fail('answerMode must be an object')
    }
    const a = answerMode as Record<string, unknown>
    const aMode = a['mode']
    if (aMode !== 'pool_only' && aMode !== 'all_chromatic' && aMode !== 'multiple_choice') {
      fail('answerMode.mode must be "pool_only", "all_chromatic", or "multiple_choice"')
    }
    if (aMode === 'multiple_choice') {
      const choiceCount = a['choiceCount']
      if (typeof choiceCount !== 'number' || !Number.isInteger(choiceCount) || choiceCount < 2) {
        fail('answerMode.choiceCount must be an integer >= 2 for multiple_choice mode')
      }
    }

    const onWrongAnswer = p['onWrongAnswer']
    if (
      onWrongAnswer !== 'auto_advance' &&
      onWrongAnswer !== 'manual_advance' &&
      onWrongAnswer !== 'block_until_correct'
    ) {
      fail('onWrongAnswer must be "auto_advance", "manual_advance", or "block_until_correct"')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      fretFrom: 0,
      fretTo: 12,
      strings: [1, 2, 3, 4, 5, 6],
      allowedNotes: NATURAL_NOTES,
      noteCount: 20,
      timer: { mode: 'free' },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'auto_advance',
    }
  }
}
