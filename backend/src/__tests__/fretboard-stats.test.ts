import { describe, it, expect, vi } from 'vitest'
import { GetFretboardStats } from '../application/usecases/ExerciseAnswers.js'
import type { ExerciseAnswer } from '../domain/model/exercise-answer.js'

const answer = (over: Partial<ExerciseAnswer>): ExerciseAnswer => ({
  id: 'a',
  practiceId: 'pr',
  plannedExerciseId: 'pex',
  exerciseId: 'ex',
  variationId: null,
  mode: 'recognition',
  questionNumber: 1,
  string: 4,
  fret: 7,
  expectedNote: 'A',
  answerNote: 'A',
  answerString: null,
  answerFret: null,
  outcome: 'correct',
  positions: null,
  responseTimeMs: 1000,
  limitMs: null,
  answeredAt: new Date('2026-01-02T10:00:00Z'),
  ...over,
})

const stats = (answers: ExerciseAnswer[], filters = {}) =>
  new GetFretboardStats({
    findAll: vi.fn().mockResolvedValue(answers),
    add: vi.fn(),
    find: vi.fn(),
  }).execute(filters)

const at = (result: Awaited<ReturnType<typeof stats>>, string: number, fret: number) =>
  result.positions.find((p) => p.string === string && p.fret === fret)!

describe('fretboard stats', () => {
  it('counts accuracy over attempts and times over answers only', async () => {
    const result = await stats(
      [
        answer({ responseTimeMs: 1000 }),
        answer({ responseTimeMs: 2000 }),
        answer({ outcome: 'wrong', responseTimeMs: 6000 }),
        answer({ outcome: 'timeout', responseTimeMs: null }),
        answer({ outcome: 'skipped', responseTimeMs: null }),
        answer({ outcome: 'interrupted', responseTimeMs: null }),
      ],
      { minSample: 4 },
    )

    expect(result.total).toMatchObject({
      presented: 6,
      attempts: 4,
      accuracy: 0.5,
      timedSample: 3,
      meanMs: 3000,
      medianMs: 2000,
      p90Ms: 5200,
    })
    expect(at(result, 4, 7)).toMatchObject({ status: 'difficulty', reasons: ['errors'] })
    expect(result.coverage).toEqual({ practised: 1, total: 78 })
  })

  it('tells never practised, too few and slow apart', async () => {
    const slow = [1, 2].map(() => answer({ responseTimeMs: 9000 }))

    const result = await stats([...slow, answer({ string: 3, fret: 2 })], { minSample: 2 })

    expect(at(result, 4, 7)).toMatchObject({ status: 'difficulty', reasons: ['slow'] })
    expect(at(result, 3, 2)).toMatchObject({ status: 'insufficient', reasons: [] })
    expect(at(result, 1, 1)).toMatchObject({ status: 'unpractised', accuracy: null })
  })

  it('spreads a locate_all question over its positions', async () => {
    const result = await stats([
      answer({
        mode: 'locate_all',
        string: null,
        fret: null,
        outcome: 'wrong',
        positions: {
          hits: [{ string: 4, fret: 7 }],
          wrong: [{ string: 4, fret: 5 }],
          missed: [{ string: 3, fret: 2 }],
        },
      }),
    ])

    expect(at(result, 4, 7)).toMatchObject({ correct: 1, medianMs: null })
    expect(at(result, 3, 2)).toMatchObject({ wrong: 1 })
    expect(at(result, 4, 5)).toMatchObject({ attempts: 0, falseSelections: 1 })
    expect(result.total.attempts).toBe(2)
  })

  it('narrows to the asked scope and refuses bad filters', async () => {
    const result = await stats([answer({})], { strings: '3', note: 'A', fretTo: 12 })

    expect(result.total.presented).toBe(0)
    expect(result.positions.map((p) => p.fret)).toEqual([2])
    await expect(stats([], { note: 'Bb' })).rejects.toMatchObject({ status: 422 })
    await expect(stats([], { mode: 'x' })).rejects.toMatchObject({ status: 422 })
  })
})
