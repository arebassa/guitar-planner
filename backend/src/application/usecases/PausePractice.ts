import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'

export class PausePractice {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string): Promise<void> {
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    if (practice.state !== 'in_progress') {
      throw Object.assign(new Error(`Practice is not in progress`), { status: 409 })
    }
    await this.repo.pause(practiceId)
  }
}
