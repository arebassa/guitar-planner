import type { ScaleRepository, UpdateScaleData } from '../../domain/ports/scale.repository.js'
import type { ScaleTypeRepository } from '../../domain/ports/scale-type.repository.js'
import type { Scale } from '../../domain/model/scale.entity.js'
import { CHROMATIC_ROOTS } from '../../domain/model/scale.entity.js'

export class UpdateScale {
  constructor(
    private readonly repo: ScaleRepository,
    private readonly scaleTypeRepo: ScaleTypeRepository,
  ) {}

  async execute(id: string, data: UpdateScaleData): Promise<Scale> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Scale not found'), { status: 404 })
    }
    if (data.root !== undefined && !(CHROMATIC_ROOTS as readonly string[]).includes(data.root)) {
      throw Object.assign(new Error(`Invalid root: ${data.root}`), { status: 422 })
    }
    if (data.scaleTypeId !== undefined) {
      const scaleType = await this.scaleTypeRepo.findById(data.scaleTypeId)
      if (!scaleType) {
        throw Object.assign(new Error(`ScaleType not found: ${data.scaleTypeId}`), { status: 422 })
      }
    }
    return this.repo.update(id, data)
  }
}
