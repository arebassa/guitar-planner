import type { SpiderwalkDrillRepository } from '../../domain/ports/spiderwalk-drill.repository.js'
import type { SpiderwalkDrill } from '../../domain/model/spiderwalk-drill.entity.js'

export class GetSpiderwalkDrill {
  constructor(private readonly repo: SpiderwalkDrillRepository) {}

  async execute(id: string): Promise<SpiderwalkDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Spiderwalk drill not found'), { status: 404 })
    }
    return drill
  }
}
