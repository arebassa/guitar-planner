import { describe, it, expect, vi } from 'vitest'
import { GetFretboardStats } from '../application/usecases/ExerciseAnswers.js'
import type { AnsweredPositions, ExerciseAnswer } from '../domain/model/exercise-answer.js'
import type { ExerciseAnswerRepository } from '../domain/ports/exercise-answer.repository.js'

const at = (string: number, fret: number) => ({ string, fret })

const answer = (over: Partial<ExerciseAnswer>): ExerciseAnswer =>
  ({
    id: 'answer-000001',
    mode: 'recognition',
    outcome: 'correct',
    string: 3,
    fret: 0,
    answerString: null,
    answerFret: null,
    expectedNote: 'G',
    positions: null,
    responseTimeMs: 1000,
    answeredAt: new Date('2026-12-27T10:00:00Z'),
    ...over,
  }) as ExerciseAnswer

const locateAll = (
  positions: Partial<AnsweredPositions>,
  outcome: ExerciseAnswer['outcome'] = 'wrong',
) =>
  answer({
    mode: 'locate_all',
    string: null,
    fret: null,
    outcome,
    positions: { hits: [], wrong: [], missed: [], ...positions },
  })

const stats = (answers: ExerciseAnswer[], filters = {}) =>
  new GetFretboardStats({
    findAll: vi.fn().mockResolvedValue(answers),
  } as unknown as ExerciseAnswerRepository).execute(filters)

// MASTIL-02 (issue #607)
describe('whole question results', () => {
  it('tells found targets apart from correct questions (the audited case)', async () => {
    const question = locateAll({ hits: [at(3, 0), at(3, 12)], wrong: [at(3, 2)] })

    const result = await stats(Array.from({ length: 5 }, () => question))

    expect(result.questions).toEqual({
      presented: 5,
      evaluated: 5,
      correct: 0,
      partial: 5,
      incorrect: 0,
      skipped: 0,
      interrupted: 0,
      accuracy: 0,
      targets: 10,
      targetsFound: 10,
      targetsMissed: 0,
      targetRate: 1,
      falseSelections: 5,
    })
    // The per-position figures stay as they were.
    expect(result.total).toMatchObject({ attempts: 10, accuracy: 1 })
  })

  it('separates correct, partial and incorrect, and leaves cut short questions out', async () => {
    const result = await stats([
      locateAll({ hits: [at(3, 0), at(3, 12)] }, 'correct'),
      locateAll({ hits: [at(3, 0)], missed: [at(3, 12)] }, 'timeout'),
      locateAll({ missed: [at(3, 0), at(3, 12)], wrong: [at(3, 2)] }),
      locateAll({ hits: [at(3, 0)], wrong: [at(3, 4)], missed: [at(3, 12)] }, 'skipped'),
      locateAll({ hits: [at(3, 0)], missed: [at(3, 12)] }, 'interrupted'),
    ])

    expect(result.questions).toMatchObject({
      presented: 5,
      evaluated: 3,
      correct: 1,
      partial: 1,
      incorrect: 1,
      skipped: 1,
      interrupted: 1,
      accuracy: 0.333,
      targets: 6,
      targetsFound: 3,
      targetsMissed: 3,
      targetRate: 0.5,
      falseSelections: 1,
    })
  })

  it('counts a wrong pick when finding one note, and no targets when naming notes', async () => {
    const result = await stats([
      answer({ mode: 'location', outcome: 'wrong', answerString: 3, answerFret: 2 }),
      answer({ mode: 'location', answerString: 3, answerFret: 0 }),
      answer({ mode: 'recognition' }),
    ])

    expect(result.questions).toMatchObject({
      evaluated: 3,
      correct: 2,
      incorrect: 1,
      targets: 2,
      targetsFound: 1,
      targetsMissed: 1,
      falseSelections: 1,
    })
    expect(result.positions.find((p) => p.string === 3 && p.fret === 2)!.falseSelections).toBe(1)
  })

  it('judges a question whole when any of its targets is in scope', async () => {
    const result = await stats(
      [
        locateAll({ hits: [at(3, 0)], missed: [at(3, 12)], wrong: [at(3, 2)] }),
        locateAll({ hits: [at(1, 3)] }, 'correct'),
      ],
      { fretTo: '5', strings: '3' },
    )

    expect(result.questions).toMatchObject({
      presented: 1,
      targets: 2,
      targetsFound: 1,
      falseSelections: 1,
    })
  })

  it('has no rates without evaluated questions', async () => {
    const result = await stats([])

    expect(result.questions).toMatchObject({ accuracy: null, targetRate: null })
  })
})
