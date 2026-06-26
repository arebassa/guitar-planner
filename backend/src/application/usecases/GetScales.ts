import type { ScaleRepository, ScaleFilterParams } from '../../domain/ports/scale.repository.js'
import type { Scale } from '../../domain/model/scale.entity.js'

export class GetScales {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(params?: ScaleFilterParams): Promise<Scale[]> {
    return this.repo.findAll(params)
  }
}
