import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'

export class ResumePractice {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string): Promise<void> {
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    if (practice.state !== 'paused') {
      throw Object.assign(new Error(`Practice is not paused`), { status: 409 })
    }
    await this.repo.resume(practiceId)
  }
}
