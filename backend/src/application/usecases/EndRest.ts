import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'

export class EndRest {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string, skipped = false): Promise<void> {
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    await this.repo.endRest(practiceId, skipped)
  }
}
