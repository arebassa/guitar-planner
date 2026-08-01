import type { TriadShapeRepository } from '../../domain/ports/triad-shape.repository.js'
import type { TriadShape, TriadShapeNote } from '../../domain/model/triad-shape.entity.js'
import { stringsOfSet } from '../../domain/services/triad-shape-math.js'

export interface UpdateTriadShapeDto {
  notes: TriadShapeNote[]
}

/** Validates that `notes` still covers exactly the shape's own `stringSet` —
 *  editing a TriadShape can move fret offsets, never change which 3 strings
 *  it uses (that's implied by `stringSet`, itself immutable via this API). */
function validateNotes(notes: TriadShapeNote[], expectedStrings: number[]): void {
  if (notes.length !== expectedStrings.length) {
    throw Object.assign(new Error(`notes must have exactly ${expectedStrings.length} entries`), {
      status: 422,
    })
  }
  const seen = new Set<number>()
  for (const note of notes) {
    if (!expectedStrings.includes(note.string)) {
      throw Object.assign(new Error(`string ${note.string} is not part of this shape`), {
        status: 422,
      })
    }
    if (seen.has(note.string)) {
      throw Object.assign(new Error(`string ${note.string} is duplicated`), { status: 422 })
    }
    seen.add(note.string)
    if (!Number.isInteger(note.fretOffset) || note.fretOffset < 0) {
      throw Object.assign(new Error('fretOffset must be a non-negative integer'), { status: 422 })
    }
  }
  if (!notes.some((n) => n.fretOffset === 0)) {
    throw Object.assign(new Error('at least one string must be at fretOffset 0'), { status: 422 })
  }
}

export class UpdateTriadShape {
  constructor(private readonly repo: TriadShapeRepository) {}

  async execute(id: string, dto: UpdateTriadShapeDto): Promise<TriadShape> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Triad shape not found'), { status: 404 })
    validateNotes(dto.notes, stringsOfSet(existing.stringSet))
    return this.repo.update(id, { notes: dto.notes })
  }
}
