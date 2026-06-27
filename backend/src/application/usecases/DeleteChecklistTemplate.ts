import type { ChecklistTemplateRepository } from '../../domain/ports/checklist-template.repository.js'

export class DeleteChecklistTemplate {
  constructor(private readonly repo: ChecklistTemplateRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error(`ChecklistTemplate not found: ${id}`), { status: 404 })
    }
    await this.repo.delete(id)
  }
}
