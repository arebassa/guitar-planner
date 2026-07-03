import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** Ordinal of a written pitch like 'C4' — octave*12 + chromatic index; -1 if invalid. */
function pitchOrdinal(n: unknown): number {
  if (typeof n !== 'string') return -1
  const m = /^([A-G]#?)(\d)$/.exec(n)
  if (!m) return -1
  const idx = CHROMATIC.indexOf(m[1])
  return idx < 0 ? -1 : parseInt(m[2], 10) * 12 + idx
}

export class SightReadingExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.SIGHT_READING

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('sight_reading payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) fail('sight_reading payload version must be 1')
    if (typeof p['scaleId'] !== 'string' || p['scaleId'].trim() === '') {
      fail('scaleId is required')
    }
    if (typeof p['scaleFingerId'] !== 'string' || p['scaleFingerId'].trim() === '') {
      fail('scaleFingerId is required')
    }
    if (!['4/4', '3/4', '2/4'].includes(p['timeSignature'] as string)) {
      fail('timeSignature must be "4/4", "3/4" or "2/4"')
    }
    if (!Number.isInteger(p['barCount']) || (p['barCount'] as number) < 1) {
      fail('barCount must be a positive integer')
    }

    const figures = p['noteFigures']
    if (typeof figures !== 'object' || figures === null) {
      fail('noteFigures is required')
    }
    const f = figures as Record<string, unknown>
    if (!['half', 'quarter', 'eighth', 'sixteenth'].some((k) => f[k] === true)) {
      fail('at least one note figure must be enabled')
    }

    if (!['stepwise', 'mixed', 'random'].includes(p['melodicContour'] as string)) {
      fail('melodicContour must be "stepwise", "mixed" or "random"')
    }

    const ranges = p['noteRanges']
    if (!Array.isArray(ranges) || ranges.length < 1) {
      fail('at least one noteRange is required')
    }
    for (const r of ranges as unknown[]) {
      if (typeof r !== 'object' || r === null) fail('each noteRange must be an object')
      const range = r as Record<string, unknown>
      const from = pitchOrdinal(range['from'])
      const to = pitchOrdinal(range['to'])
      if (from < 0 || to < 0) {
        fail('noteRange from/to must be valid written pitches (e.g. "C4")')
      }
      if (from >= to) fail('noteRange "to" must be higher than "from"')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      scaleId: '',
      scaleFingerId: '',
      timeSignature: '4/4',
      barCount: 8,
      noteFigures: { half: false, quarter: true, eighth: true, sixteenth: false },
      includeRests: false,
      melodicContour: 'mixed',
      noteRanges: [],
      showPreparationScreen: true,
    }
  }
}
