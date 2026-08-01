import { describe, it, expect, vi } from 'vitest'
import { UpdateTriadShape } from '../application/usecases/UpdateTriadShape.js'
import type { TriadShapeRepository } from '../domain/ports/triad-shape.repository.js'
import type { TriadShape } from '../domain/model/triad-shape.entity.js'

const baseShape: TriadShape = {
  id: 'shape-1',
  quality: 'major',
  stringSet: '4-3-2',
  inversion: 'root',
  notes: [
    { string: 4, fretOffset: 2 },
    { string: 3, fretOffset: 1 },
    { string: 2, fretOffset: 0 },
  ],
  source: 'seed',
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

describe('UpdateTriadShape', () => {
  it('updates the notes when valid', async () => {
    const repo = makeRepo()
    const newNotes = [
      { string: 4, fretOffset: 0 },
      { string: 3, fretOffset: 1 },
      { string: 2, fretOffset: 2 },
    ]
    const result = await new UpdateTriadShape(repo).execute('shape-1', { notes: newNotes })
    expect(repo.update).toHaveBeenCalledWith('shape-1', { notes: newNotes })
    expect(result.notes).toEqual(newNotes)
  })

  it('throws 404 when the shape does not exist', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => null) })
    await expect(
      new UpdateTriadShape(repo).execute('missing', {
        notes: [
          { string: 4, fretOffset: 0 },
          { string: 3, fretOffset: 0 },
          { string: 2, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 404 })
  })

  it('rejects notes with the wrong number of entries', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 4, fretOffset: 0 },
          { string: 3, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects a note for a string outside the shape’s own stringSet', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 6, fretOffset: 0 },
          { string: 3, fretOffset: 0 },
          { string: 2, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects duplicate strings', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 4, fretOffset: 0 },
          { string: 4, fretOffset: 1 },
          { string: 2, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects a negative fretOffset', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 4, fretOffset: -1 },
          { string: 3, fretOffset: 0 },
          { string: 2, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects a non-integer fretOffset', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 4, fretOffset: 1.5 },
          { string: 3, fretOffset: 0 },
          { string: 2, fretOffset: 0 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects when no string is at fretOffset 0', async () => {
    const repo = makeRepo()
    await expect(
      new UpdateTriadShape(repo).execute('shape-1', {
        notes: [
          { string: 4, fretOffset: 3 },
          { string: 3, fretOffset: 2 },
          { string: 2, fretOffset: 1 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 })
  })
})
