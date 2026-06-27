import type {
  ChecklistTemplateRepository,
  CreateChecklistTemplateData,
} from '../../domain/ports/checklist-template.repository.js'
import type { ChecklistTemplate } from '../../domain/model/checklist-template.entity.js'

export class CreateChecklistTemplate {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(data: CreateChecklistTemplateData): Promise<ChecklistTemplate> {
    this.validate(data)
    return this.repo.create(data)
  }

  private validate(data: CreateChecklistTemplateData): void {
    if (!data.name?.trim()) {
      throw Object.assign(new Error('Name is required'), { status: 422 })
    }
    if (!data.items?.length || data.items.every((i) => !i.trim())) {
      throw Object.assign(new Error('items must have at least one non-empty string'), {
        status: 422,
      })
    }
  }
}
