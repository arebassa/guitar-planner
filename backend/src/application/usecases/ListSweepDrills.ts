import type { SweepDrillRepository } from '../../domain/ports/sweep-drill.repository.js'
import type { SweepDrill } from '../../domain/model/sweep-drill.entity.js'

export class ListSweepDrills {
  constructor(private readonly repo: SweepDrillRepository) {}

  async execute(q?: string): Promise<SweepDrill[]> {
    return this.repo.findAll(q)
  }
}
