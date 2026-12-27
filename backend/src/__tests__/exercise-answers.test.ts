import { describe, it, expect, vi } from 'vitest'
import { ListAnswers, RecordAnswers } from '../application/usecases/ExerciseAnswers.js'

const answer = {
  id: 'answer-0001',
  mode: 'recognition',
  questionNumber: 1,
  string: 4,
  fret: 7,
  expectedNote: 'A',
  answerNote: null,
  answerString: null,
  answerFret: null,
  positions: null,
  outcome: 'timeout',
  responseTimeMs: null,
  limitMs: 5000,
}

function setup(state = 'in_progress') {
  const add = vi.fn()
  const find = vi.fn().mockResolvedValue({ total: 0, items: [] })
  const practices = {
    findById: vi.fn().mockResolvedValue({ state, plannedExercises: [{ id: 'pex' }] }),
  }
  const repo = { add, find, findAll: vi.fn().mockResolvedValue([]) }
  return {
    add,
    find,
    record: new RecordAnswers(practices as never, repo),
    list: new ListAnswers(repo),
  }
}

describe('exercise answers', () => {
  it('stores only the known fields', async () => {
    const { add, record } = setup('completed')

    await record.execute('pr', 'pex', [{ ...answer, extra: true }])

    expect(add).toHaveBeenCalledWith('pex', [answer])
  })

  it('keeps hits, wrong and missed positions of a locate_all question', async () => {
    const { add, record } = setup()
    const several = {
      ...answer,
      mode: 'locate_all',
      string: null,
      fret: null,
      positions: { hits: [{ string: 4, fret: 7 }], wrong: [], missed: [{ string: 3, fret: 2 }] },
    }

    await record.execute('pr', 'pex', [several])

    expect(add).toHaveBeenCalledWith('pex', [several])
    await expect(
      record.execute('pr', 'pex', [{ ...several, positions: null }]),
    ).rejects.toMatchObject({ status: 422 })
  })

  it.each([
    ['planned', 'pex', [answer], 409],
    ['in_progress', 'other', [answer], 404],
    ['in_progress', 'pex', [], 422],
    ['in_progress', 'pex', [{ ...answer, outcome: 'maybe' }], 422],
    ['in_progress', 'pex', [{ ...answer, string: 7 }], 422],
    ['in_progress', 'pex', [{ ...answer, responseTimeMs: -1 }], 422],
  ])('refuses (%s, %s)', async (state, pex, answers, status) => {
    const { add, record } = setup(state)

    await expect(record.execute('pr', pex, answers)).rejects.toMatchObject({ status })
    expect(add).not.toHaveBeenCalled()
  })

  it('takes a whole day range', async () => {
    const { find, list } = setup()

    await list.execute({ from: '2026-01-02', to: '2026-01-02' })

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        page: 1,
        pageSize: 100,
      }),
    )
    await expect(list.execute({ from: 'yesterday' })).rejects.toMatchObject({ status: 422 })
  })
})
