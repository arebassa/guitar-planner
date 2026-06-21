import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import type { StrummingPattern } from '../../domain/model/strumming-pattern.entity.js'

export class GetStrummingPatterns {
  constructor(private readonly repo: StrummingPatternRepository) {}

  async execute(): Promise<StrummingPattern[]> {
    return this.repo.findAll()
  }
}
