import type { ScaleRepository, CreateScaleData } from '../../domain/ports/scale.repository.js'
import type { Scale } from '../../domain/model/scale.entity.js'
import { CHROMATIC_ROOTS, SCALE_TYPES } from '../../domain/model/scale.entity.js'

export class CreateScale {
  constructor(private readonly repo: ScaleRepository) {}

  async execute(data: CreateScaleData): Promise<Scale> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateScaleData): void {
    if (!(CHROMATIC_ROOTS as readonly string[]).includes(data.root)) {
      throw Object.assign(new Error(`Invalid root: ${data.root}`), { status: 422 })
    }
    if (!(SCALE_TYPES as readonly string[]).includes(data.scaleType)) {
      throw Object.assign(new Error(`Invalid scaleType: ${data.scaleType}`), { status: 422 })
    }
  }
}
