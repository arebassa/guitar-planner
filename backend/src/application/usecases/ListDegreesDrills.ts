import type { DegreesDrillRepository } from '../../domain/ports/degrees-drill.repository.js'
import type { DegreesDrill } from '../../domain/model/degrees-drill.entity.js'

export class ListDegreesDrills {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(q?: string): Promise<DegreesDrill[]> {
    return this.repo.findAll(q)
  }
}
