import type { ChecklistTemplateRepository } from '../../domain/ports/checklist-template.repository.js'

export class GetChecklistTemplateTags {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(): Promise<string[]> {
    return this.repo.getTags()
  }
}
