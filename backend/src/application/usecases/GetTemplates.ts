import type { PracticeTemplate } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class GetTemplates {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(includeArchived?: boolean): Promise<ReadonlyArray<PracticeTemplate>> {
    return this.repo.findAll(includeArchived)
  }
}
