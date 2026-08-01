import type { TriadShapeRepository } from '../../domain/ports/triad-shape.repository.js'
import type { TriadShape } from '../../domain/model/triad-shape.entity.js'

export class GetAllTriadShapes {
  constructor(private readonly repo: TriadShapeRepository) {}

  async execute(): Promise<TriadShape[]> {
    return this.repo.findAll()
  }
}
