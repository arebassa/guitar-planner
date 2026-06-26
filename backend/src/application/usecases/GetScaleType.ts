import type { ScaleTypeRepository } from '../../domain/ports/scale-type.repository.js'
import type { ScaleTypeWithCount } from '../../domain/model/scale-type.entity.js'

export class GetScaleType {
  constructor(private readonly repo: ScaleTypeRepository) {}

  async execute(id: string): Promise<ScaleTypeWithCount> {
    const scaleType = await this.repo.findById(id)
    if (!scaleType) {
      throw Object.assign(new Error('ScaleType not found'), { status: 404 })
    }
    return scaleType
  }
}
