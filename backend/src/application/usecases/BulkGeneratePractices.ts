import type { Practice } from '../../domain/model/practice.entity.js'
import type { PracticeRepository } from '../../domain/ports/practice.repository.js'
import type { GeneratePractice } from './GeneratePractice.js'

export interface BulkSlot {
  date: string
  templateId: string
  label?: string | null
}

export class BulkGeneratePractices {
  constructor(
    private readonly generatePractice: GeneratePractice,
    private readonly practiceRepo: PracticeRepository,
  ) {}

  async execute(slots: BulkSlot[]): Promise<Practice[]> {
    const results: Practice[] = []
    for (const slot of slots) {
      const [practice] = await this.generatePractice.execute(slot.templateId, 1)
      const scheduled = await this.practiceRepo.updateSchedule(practice.id, {
        scheduledDate: new Date(slot.date),
        label: slot.label ?? null,
      })
      results.push(scheduled)
    }
    return results
  }
}
