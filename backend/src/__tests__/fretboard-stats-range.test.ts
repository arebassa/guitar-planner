import { describe, it, expect, vi } from 'vitest'
import { GetFretboardStats } from '../application/usecases/ExerciseAnswers.js'
import type { ExerciseAnswer } from '../domain/model/exercise-answer.js'
import type { ExerciseAnswerRepository } from '../domain/ports/exercise-answer.repository.js'

const at = (string: number, fret: number) => ({ string, fret })

/** A locate_all question on G, as the drill records it. */
function locateAll(
  positions: Partial<NonNullable<ExerciseAnswer['positions']>>,
  overrides: Partial<ExerciseAnswer> = {},
): ExerciseAnswer {
  return {
    id: 'answer-000001',
    mode: 'locate_all',
    outcome: 'correct',
    string: null,
    fret: null,
    answerString: null,
    answerFret: null,
    expectedNote: 'G',
    positions: { hits: [], wrong: [], missed: [], ...positions },
    responseTimeMs: 2000,
    answeredAt: new Date('2026-12-27T10:00:00Z'),
    ...overrides,
  } as ExerciseAnswer
}

const stats = (answers: ExerciseAnswer[], filters = {}) =>
  new GetFretboardStats({
    findAll: vi.fn().mockResolvedValue(answers),
  } as unknown as ExerciseAnswerRepository).execute(filters)

const position = (result: Awaited<ReturnType<typeof stats>>, string: number, fret: number) =>
  result.positions.find((p) => p.string === string && p.fret === fret)

// MASTIL-01 (issue #606)
describe('default fret range', () => {
  it('reaches a locate_all hit above fret 12', async () => {
    const result = await stats([locateAll({ hits: [at(1, 15)] })])

    expect(result.scope.fretTo).toBe(15)
    expect(result.total).toMatchObject({ attempts: 1, correct: 1 })
    expect(position(result, 1, 15)).toMatchObject({ correct: 1 })
  })

  it('reaches a locate_all missed position above fret 12', async () => {
    const result = await stats([
      locateAll({ hits: [at(1, 3)], missed: [at(4, 17)] }, { outcome: 'wrong' }),
    ])

    expect(result.scope.fretTo).toBe(17)
    expect(position(result, 4, 17)).toMatchObject({ wrong: 1 })
  })

  it('reaches a wrong pick above fret 12', async () => {
    const result = await stats([
      locateAll({ hits: [at(1, 3)], wrong: [at(2, 19)] }, { outcome: 'wrong' }),
    ])

    expect(result.scope.fretTo).toBe(19)
    expect(position(result, 2, 19)!.falseSelections).toBe(1)
  })

  it('keeps an explicit upper fret', async () => {
    const result = await stats([locateAll({ hits: [at(1, 15)] })], { fretTo: '12' })

    expect(result.scope.fretTo).toBe(12)
    expect(result.total.attempts).toBe(0)
  })
})
