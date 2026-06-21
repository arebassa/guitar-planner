import type {
  StrummingPatternRepository,
  UpdateStrummingPatternData,
} from '../../domain/ports/strumming-pattern.repository.js'
import type { StrummingPattern } from '../../domain/model/strumming-pattern.entity.js'

export class UpdateStrummingPattern {
  constructor(private readonly repo: StrummingPatternRepository) {}

  async execute(id: string, data: UpdateStrummingPatternData): Promise<StrummingPattern> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Strumming pattern not found'), { status: 404 })
    }
    return this.repo.update(id, data)
  }
}
