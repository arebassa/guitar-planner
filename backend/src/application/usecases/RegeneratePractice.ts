import type { Practice } from '../../domain/model/practice.entity.js'
import type { PracticeRepository } from '../../domain/ports/practice.repository.js'
import type { GeneratePractice } from './GeneratePractice.js'

export class RegeneratePractice {
  constructor(
    private readonly practiceRepo: PracticeRepository,
    private readonly generatePractice: GeneratePractice,
  ) {}

  async execute(practiceId: string): Promise<Practice> {
    const original = await this.practiceRepo.findById(practiceId)
    if (!original) throw Object.assign(new Error('Practice not found'), { status: 404 })
    if (!original.templateId) {
      throw Object.assign(new Error('Cannot regenerate: practice has no template'), { status: 400 })
    }

    const [newPractice] = await this.generatePractice.execute(original.templateId, 1, practiceId)
    return newPractice
  }
}
