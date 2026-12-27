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

  /** All or nothing (issue #618): every slot is planned before any is written. */
  async execute(slots: BulkSlot[]): Promise<Practice[]> {
    const planned = []
    for (const { date, templateId, label } of slots) {
      const scheduledDate = new Date(date)
      if (Number.isNaN(scheduledDate.getTime())) {
        throw Object.assign(new Error(`Invalid date: ${date}`), { status: 422 })
      }
      const data = await this.generatePractice.plan(templateId)
      planned.push({ ...data, scheduledDate, label: label ?? null })
    }
    return this.practiceRepo.createMany(planned)
  }
}
