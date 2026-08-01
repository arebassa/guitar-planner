import { describe, it, expect, vi } from 'vitest'
import { RestoreTriadShape } from '../application/usecases/RestoreTriadShape.js'
import { computeCanonicalTriadShapeNotes } from '../domain/services/triad-shape-math.js'
import type { TriadShapeRepository } from '../domain/ports/triad-shape.repository.js'
import type { TriadShape } from '../domain/model/triad-shape.entity.js'

const baseShape: TriadShape = {
  id: 'shape-1',
  quality: 'diminished',
  stringSet: '3-2-1',
  inversion: 'second',
  notes: [
    // deliberately "wrong" — a hand-edited shape that no longer matches theory
    { string: 3, fretOffset: 5 },
    { string: 2, fretOffset: 5 },
    { string: 1, fretOffset: 5 },
  ],
  source: 'user',
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeRepo(overrides: Partial<TriadShapeRepository> = {}): TriadShapeRepository {
  return {
    findAll: vi.fn(async () => [baseShape]),
    findById: vi.fn(async () => baseShape),
    update: vi.fn(async (id, data) => ({ ...baseShape, id, notes: data.notes })),
    ...overrides,
  }
}

describe('RestoreTriadShape', () => {
  it('overwrites the notes with the recomputed canonical value for this quality/stringSet/inversion', async () => {
    const repo = makeRepo()
    const expected = computeCanonicalTriadShapeNotes('diminished', '3-2-1', 'second')

    const result = await new RestoreTriadShape(repo).execute('shape-1')

    expect(repo.update).toHaveBeenCalledWith('shape-1', { notes: expected })
    expect(result.notes).toEqual(expected)
  })

  it('does not change source — restoring does not turn a user-edited row back into "seed"', async () => {
    const repo = makeRepo()
    const result = await new RestoreTriadShape(repo).execute('shape-1')
    expect(result.source).toBe('user')
  })

  it('throws 404 when the shape does not exist', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => null) })
    await expect(new RestoreTriadShape(repo).execute('missing')).rejects.toMatchObject({
      status: 404,
    })
  })
})
