import type { CompleteData, ExecutionRepository } from '../../domain/ports/execution.repository.js'
import type { Practice } from '../../domain/model/practice.entity.js'

export class CompletePractice {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string, data?: CompleteData): Promise<Practice> {
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    if (practice.state !== 'in_progress' && practice.state !== 'paused') {
      throw Object.assign(new Error(`Practice is not active`), { status: 409 })
    }
    return this.repo.complete(practiceId, data)
  }
}
