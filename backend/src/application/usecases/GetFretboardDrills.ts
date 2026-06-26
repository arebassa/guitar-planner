import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import type { FretboardDrill } from '../../domain/model/fretboard-drill.entity.js'

export class GetFretboardDrills {
  constructor(private readonly repo: FretboardDrillRepository) {}

  async execute(q?: string): Promise<FretboardDrill[]> {
    return this.repo.findAll(q)
  }
}
