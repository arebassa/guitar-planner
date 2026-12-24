import { describe, it, expect, vi } from 'vitest'
import { validateLibraryReferences } from '../domain/services/exercise-reference.service.js'
import type { LibraryReference } from '../domain/ports/exercise-type.port.js'
import { ChordChangesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/chord-changes-exercise-type.plugin.js'

const references: readonly LibraryReference[] = new ChordChangesExerciseTypePlugin().describe()
  .references

const library = (...known: string[]) => ({
  exists: vi.fn(async (_: string, id: string, parentId?: string) =>
    known.includes(parentId ? `${parentId}/${id}` : id),
  ),
})

const payload = {
  chords: [
    { chordId: 'c1', fingeringId: null },
    { chordId: 'c2', fingeringId: 'f2' },
  ],
}

describe('validateLibraryReferences (ADR-0079)', () => {
  it('accepts ids that exist, skipping empty ones', async () => {
    const lib = library('c1', 'c2', 'c2/f2')
    await validateLibraryReferences(references, payload, lib)
    expect(lib.exists).toHaveBeenCalledTimes(3)
  })

  it('rejects an unknown id inside an array', async () => {
    await expect(
      validateLibraryReferences(references, payload, library('c1', 'c2/f2')),
    ).rejects.toMatchObject({ status: 422, message: /chords\[\]\.chordId: no chord with id "c2"/ })
  })

  it('rejects a fingering that belongs to another chord', async () => {
    await expect(
      validateLibraryReferences(references, payload, library('c1', 'c2', 'c1/f2')),
    ).rejects.toMatchObject({ status: 422, message: /fingeringId/ })
  })
})
