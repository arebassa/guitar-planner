import type {
  ScaleTypeRepository,
  ScaleTypeFilterParams,
} from '../../domain/ports/scale-type.repository.js'
import type { ScaleTypeWithCount } from '../../domain/model/scale-type.entity.js'

export class GetScaleTypes {
  constructor(private readonly repo: ScaleTypeRepository) {}

  async execute(params?: ScaleTypeFilterParams): Promise<ScaleTypeWithCount[]> {
    return this.repo.findAll(params)
  }
}
