import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import type { StrummingPattern } from '../../domain/model/strumming-pattern.entity.js'

export class GetStrummingPattern {
  constructor(private readonly repo: StrummingPatternRepository) {}

  async execute(id: string): Promise<StrummingPattern> {
    const pattern = await this.repo.findById(id)
    if (!pattern) {
      throw Object.assign(new Error('Strumming pattern not found'), { status: 404 })
    }
    return pattern
  }
}
