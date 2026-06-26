import type { PracticeWithMeta } from '../../domain/model/practice.entity.js'
import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class GetPracticesByDate {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(date: Date): Promise<PracticeWithMeta[]> {
    return this.repo.findByDate(date)
  }
}
