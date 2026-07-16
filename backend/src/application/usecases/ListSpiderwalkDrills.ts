import type { SpiderwalkDrillRepository } from '../../domain/ports/spiderwalk-drill.repository.js'
import type { SpiderwalkDrill } from '../../domain/model/spiderwalk-drill.entity.js'

export class ListSpiderwalkDrills {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(q?: string): Promise<SpiderwalkDrill[]> {
    return this.repo.findAll(q)
  }
}
