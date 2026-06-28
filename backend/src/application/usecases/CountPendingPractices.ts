import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class CountPendingPractices {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(from: Date, to: Date, weekdays: number[]): Promise<number> {
    return this.repo.countPendingByRange(from, to, weekdays)
  }
}
