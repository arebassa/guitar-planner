import type { Practice } from '../../domain/model/practice.entity.js'
import type {
  PracticeRepository,
  UpdateScheduleData,
} from '../../domain/ports/practice.repository.js'

export class UpdatePracticeSchedule {
  constructor(private readonly repo: PracticeRepository) {}

  async execute(id: string, data: UpdateScheduleData): Promise<Practice> {
    const practice = await this.repo.findById(id)
    if (!practice) {
      const err = new Error('Practice not found')
      ;(err as { status?: number }).status = 404
      throw err
    }
    return this.repo.updateSchedule(id, data)
  }
}
