import type { PracticeRepository } from '../../domain/ports/practice.repository.js'
import type { Practice } from '../../domain/model/practice.entity.js'

export class GetPracticeById {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(id: string): Promise<Practice> {
    const practice = await this.repo.findById(id)
    if (!practice) {
      throw Object.assign(new Error(`Practice not found: ${id}`), { status: 404 })
    }
    return practice
  }
}
