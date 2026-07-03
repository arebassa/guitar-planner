import type { DegreesDrillRepository } from '../../domain/ports/degrees-drill.repository.js'
import type { DegreesDrill } from '../../domain/model/degrees-drill.entity.js'

export class GetDegreesDrill {
  constructor(private readonly repo: DegreesDrillRepository) {}

  async execute(id: string): Promise<DegreesDrill> {
    const drill = await this.repo.findById(id)
    if (!drill) {
      throw Object.assign(new Error('Degrees drill not found'), { status: 404 })
    }
    return drill
  }
}
