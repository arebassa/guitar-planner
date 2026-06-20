import type { PracticeTemplate } from '../../domain/model/template.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class ArchiveTemplate {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(id: string): Promise<PracticeTemplate> {
    const template = await this.repo.findById(id)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    const isDefault = await this.repo.isDefaultOptimalTemplate(id)
    if (isDefault) {
      throw Object.assign(
        new Error('Cannot archive: template is set as the default optimal template'),
        { status: 409 },
      )
    }

    return this.repo.archive(id)
  }
}
