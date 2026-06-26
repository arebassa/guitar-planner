import type { PracticeWithMeta } from '../../domain/model/practice.entity.js'
import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class GetUnscheduledPractices {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(): Promise<PracticeWithMeta[]> {
    return this.repo.findUnscheduled()
  }
}
