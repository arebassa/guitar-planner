import type { ChecklistTemplateRepository } from '../../domain/ports/checklist-template.repository.js'
import type { ChecklistTemplate } from '../../domain/model/checklist-template.entity.js'

export class GetChecklistTemplates {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(q?: string, tag?: string): Promise<ChecklistTemplate[]> {
    return this.repo.findAll(q, tag)
  }
}
