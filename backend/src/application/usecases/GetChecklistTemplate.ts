import type { ChecklistTemplateRepository } from '../../domain/ports/checklist-template.repository.js'
import type { ChecklistTemplate } from '../../domain/model/checklist-template.entity.js'

export class GetChecklistTemplate {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(id: string): Promise<ChecklistTemplate> {
    const template = await this.repo.findById(id)
    if (!template) {
      throw Object.assign(new Error(`ChecklistTemplate not found: ${id}`), { status: 404 })
    }
    return template
  }
}
