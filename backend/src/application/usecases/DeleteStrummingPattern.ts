import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'

export class DeleteStrummingPattern {
  constructor(private readonly repo: StrummingPatternRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error('Strumming pattern not found'), { status: 404 })
    }
    return this.repo.delete(id)
  }
}
