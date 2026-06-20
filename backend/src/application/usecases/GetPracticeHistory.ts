import type { PracticeRepository } from '../../domain/ports/practice.repository.js'
import type { PracticeWithDurations, PaginatedResult } from '../../domain/model/practice.entity.js'

export class GetPracticeHistory {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(page: number, pageSize: number): Promise<PaginatedResult<PracticeWithDurations>> {
    return this.repo.findHistory(page, pageSize)
  }
}
