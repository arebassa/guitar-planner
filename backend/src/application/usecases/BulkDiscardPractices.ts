import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class BulkDiscardPractices {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(from: Date, to: Date, weekdays: number[]): Promise<void> {
    return this.repo.discardPendingByRange(from, to, weekdays)
  }
}
