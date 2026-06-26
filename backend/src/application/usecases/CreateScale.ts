import type { ScaleRepository, CreateScaleData } from '../../domain/ports/scale.repository.js'
import type { ScaleTypeRepository } from '../../domain/ports/scale-type.repository.js'
import type { Scale } from '../../domain/model/scale.entity.js'
import { CHROMATIC_ROOTS } from '../../domain/model/scale.entity.js'

export class CreateScale {
  constructor(
    private readonly repo: ScaleRepository,
    private readonly scaleTypeRepo: ScaleTypeRepository,
  ) {}

  async execute(data: CreateScaleData): Promise<Scale> {
    await this.validate(data)
    return this.repo.create(data)
  }

  private async validate(data: CreateScaleData): Promise<void> {
    if (!(CHROMATIC_ROOTS as readonly string[]).includes(data.root)) {
      throw Object.assign(new Error(`Invalid root: ${data.root}`), { status: 422 })
    }
    if (!data.scaleTypeId) {
      throw Object.assign(new Error('scaleTypeId is required'), { status: 422 })
    }
    const scaleType = await this.scaleTypeRepo.findById(data.scaleTypeId)
    if (!scaleType) {
      throw Object.assign(new Error(`ScaleType not found: ${data.scaleTypeId}`), { status: 422 })
    }
  }
}
