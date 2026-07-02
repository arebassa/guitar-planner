import type { SweepDrillRepository } from '../../domain/ports/sweep-drill.repository.js'
import type { SweepDrill } from '../../domain/model/sweep-drill.entity.js'

export class GetSweepDrill {
  constructor(private readonly repo: SweepDrillRepository) {}

  async execute(id: string): Promise<SweepDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Sweep drill not found'), { status: 404 })
    }
    return drill
  }
}
