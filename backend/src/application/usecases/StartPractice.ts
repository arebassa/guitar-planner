import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'
import type { Practice } from '../../domain/model/practice.entity.js'

export class StartPractice {
  constructor(private readonly repo: ExecutionRepository) {}

  async execute(practiceId: string): Promise<Practice> {
    const active = await this.repo.findActive()
    if (active) {
      throw Object.assign(new Error(`Another practice is already active: ${active.id}`), {
        status: 409,
      })
    }
    const practice = await this.repo.findById(practiceId)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${practiceId}`), { status: 404 })
    }
    if (practice.state !== 'pending') {
      throw Object.assign(new Error(`Practice cannot be started from state: ${practice.state}`), {
        status: 409,
      })
    }
    return this.repo.start(practiceId)
  }
}
