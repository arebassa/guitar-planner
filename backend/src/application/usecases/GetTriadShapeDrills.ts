import type { TriadShapeDrillRepository } from '../../domain/ports/triad-shape-drill.repository.js'
import type { TriadShapeDrill } from '../../domain/model/triad-shape-drill.entity.js'

export class GetTriadShapeDrills {
  constructor(private readonly repo: TriadShapeDrillRepository) {}

  async execute(q?: string): Promise<TriadShapeDrill[]> {
    return this.repo.findAll(q)
  }
}
