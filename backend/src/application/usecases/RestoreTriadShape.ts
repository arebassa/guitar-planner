import type { TriadShapeRepository } from '../../domain/ports/triad-shape.repository.js'
import type { TriadShape } from '../../domain/model/triad-shape.entity.js'
import { computeCanonicalTriadShapeNotes } from '../../domain/services/triad-shape-math.js'

/** Recomputes a single TriadShape's canonical fingering from standard triad
 *  theory and overwrites it — no separate stored "original" backup exists;
 *  the same formula that seeds all 48 shapes (issue #507) is simply run
 *  again for this one `(quality, stringSet, inversion)` combination. */
export class RestoreTriadShape {
  constructor(private readonly repo: TriadShapeRepository) {}

  async execute(id: string): Promise<TriadShape> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Triad shape not found'), { status: 404 })
    const notes = computeCanonicalTriadShapeNotes(
      existing.quality,
      existing.stringSet,
      existing.inversion,
    )
    return this.repo.update(id, { notes })
  }
}
