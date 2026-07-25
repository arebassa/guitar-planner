import type { TemplateRepository } from '../../domain/ports/template.repository.js'

export class DeleteTemplate {
  constructor(private readonly repo: TemplateRepository) {}

  async execute(id: string): Promise<void> {
    const template = await this.repo.findById(id)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    const hasHistory = await this.repo.hasAnyPractice(id)
    if (hasHistory) {
      throw Object.assign(new Error('Cannot delete: template has generated practices'), {
        status: 409,
      })
    }

    await this.repo.delete(id)
  }
}
