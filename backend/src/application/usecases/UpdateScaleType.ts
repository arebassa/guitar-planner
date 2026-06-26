import type {
  ScaleTypeRepository,
  UpdateScaleTypeData,
} from '../../domain/ports/scale-type.repository.js'
import type { ScaleType } from '../../domain/model/scale-type.entity.js'
import { validateIntervals } from '../../domain/model/scale-type.entity.js'

export class UpdateScaleType {
  constructor(private readonly repo: ScaleTypeRepository) {}

  async execute(id: string, data: UpdateScaleTypeData): Promise<ScaleType> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('ScaleType not found'), { status: 404 })
    }
    if (data.name !== undefined && !data.name.trim()) {
      throw Object.assign(new Error('name cannot be empty'), { status: 422 })
    }
    if (data.intervals !== undefined) {
      if (!validateIntervals(data.intervals)) {
        throw Object.assign(
          new Error('intervals must be an array of integers 0–11, include 0, be sorted ascending'),
          { status: 422 },
        )
      }
      if (data.intervals.length < 2) {
        throw Object.assign(new Error('intervals must have at least 2 elements'), { status: 422 })
      }
    }
    return this.repo.update(id, data)
  }
}
