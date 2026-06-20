import type { PracticeRepository } from '../../domain/ports/practice.repository.js'

export class DiscardPractice {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(id: string): Promise<void> {
    const practice = await this.repo.findById(id)
    if (!practice) throw Object.assign(new Error('Practice not found'), { status: 404 })
    if (practice.state !== 'pending') {
      throw Object.assign(new Error('Cannot discard: practice has already started'), {
        status: 409,
      })
    }
    await this.repo.discard(id)
  }
}
