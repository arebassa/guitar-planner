import type { TriadShapeRepository } from '../../domain/ports/triad-shape.repository.js'
import type { TriadShape } from '../../domain/model/triad-shape.entity.js'

export class GetTriadShape {
  constructor(private readonly repo: TriadShapeRepository) {}

  async execute(id: string): Promise<TriadShape> {
    const shape = await this.repo.findById(id)
    if (!shape) throw Object.assign(new Error('Triad shape not found'), { status: 404 })
    return shape
  }
}
