import type { ScaleRepository } from '../../domain/ports/scale.repository.js'
import type { Scale } from '../../domain/model/scale.entity.js'

export class GetScale {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(id: string): Promise<Scale> {
    const scale = await this.repo.findById(id)
    if (!scale) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    return scale
  }
}
