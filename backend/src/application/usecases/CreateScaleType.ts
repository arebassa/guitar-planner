import type {
  ScaleTypeRepository,
  CreateScaleTypeData,
} from '../../domain/ports/scale-type.repository.js'
import type { ScaleType } from '../../domain/model/scale-type.entity.js'
import { validateIntervals } from '../../domain/model/scale-type.entity.js'

export class CreateScaleType {
  constructor(private readonly repo: ScaleTypeRepository) {}

  async execute(data: CreateScaleTypeData): Promise<ScaleType> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateScaleTypeData): void {
    if (!data.name || !data.name.trim()) {
      throw Object.assign(new Error('name is required'), { status: 422 })
    }
    if (!data.intervals) {
      throw Object.assign(new Error('intervals is required'), { status: 422 })
    }
    if (!validateIntervals(data.intervals)) {
      throw Object.assign(
        new Error(
          'intervals must be an array of integers 0–11, include 0, be sorted ascending, and have at least 2 elements',
        ),
        { status: 422 },
      )
    }
    if (data.intervals.length < 2) {
      throw Object.assign(new Error('intervals must have at least 2 elements'), { status: 422 })
    }
  }
}
