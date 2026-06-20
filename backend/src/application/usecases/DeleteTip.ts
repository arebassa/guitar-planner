import type { TipRepository } from '../../domain/ports/tip.repository.js'

export class DeleteTip {
  constructor(private readonly repo: TipRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error(`Tip not found: ${id}`), { status: 404 })
    }
    return this.repo.delete(id)
  }
}
