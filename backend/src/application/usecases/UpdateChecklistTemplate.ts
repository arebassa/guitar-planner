import type {
  ChecklistTemplateRepository,
  UpdateChecklistTemplateData,
} from '../../domain/ports/checklist-template.repository.js'
import type { ChecklistTemplate } from '../../domain/model/checklist-template.entity.js'

export class UpdateChecklistTemplate {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(id: string, data: UpdateChecklistTemplateData): Promise<ChecklistTemplate> {
    this.validate(data)
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error(`ChecklistTemplate not found: ${id}`), { status: 404 })
    }
    return this.repo.update(id, data)
  }

  private validate(data: UpdateChecklistTemplateData): void {
    if (data.name !== undefined && !data.name.trim()) {
      throw Object.assign(new Error('Name cannot be empty'), { status: 422 })
    }
    if (data.items !== undefined && (!data.items.length || data.items.every((i) => !i.trim()))) {
      throw Object.assign(new Error('items must have at least one non-empty string'), {
        status: 422,
      })
    }
  }
}
