import type { TriadDrillRepository } from '../../domain/ports/triad-drill.repository.js'
import type { TriadDrill } from '../../domain/model/triad-drill.entity.js'

export class GetTriadDrill {
  constructor(private readonly repo: TriadDrillRepository) {}

  async execute(id: string): Promise<TriadDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Triad drill not found'), { status: 404 })
    }
    return drill
  }
}
