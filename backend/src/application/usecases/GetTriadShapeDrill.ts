import type { TriadShapeDrillRepository } from '../../domain/ports/triad-shape-drill.repository.js'
import type { TriadShapeDrill } from '../../domain/model/triad-shape-drill.entity.js'

export class GetTriadShapeDrill {
  constructor(private readonly repo: TriadShapeDrillRepository) {}

  async execute(id: string): Promise<TriadShapeDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Triad shape drill not found'), { status: 404 })
    }
    return drill
  }
}
