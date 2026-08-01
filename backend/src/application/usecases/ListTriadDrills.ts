import type { TriadDrillRepository } from '../../domain/ports/triad-drill.repository.js'
import type { TriadDrill } from '../../domain/model/triad-drill.entity.js'

export class ListTriadDrills {
  constructor(private readonly repo: TriadDrillRepository) {}

  async execute(q?: string): Promise<TriadDrill[]> {
    return this.repo.findAll(q)
  }
}
