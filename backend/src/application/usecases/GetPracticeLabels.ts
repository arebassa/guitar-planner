import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class GetPracticeLabels {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(): Promise<string[]> {
    return this.repo.getDistinctLabels()
  }
}
