import type { TipRepository, UpdateTipData } from '../../domain/ports/tip.repository.js'
import type { Tip } from '../../domain/model/tip.entity.js'

export class UpdateTip {
  constructor(private readonly repo: TipRepository) {}

  async execute(id: string, data: UpdateTipData): Promise<Tip> {
    const existing = await this.repo.findById(id)
    if (!existing) {
      throw Object.assign(new Error(`Tip not found: ${id}`), { status: 404 })
    }
    return this.repo.update(id, data)
  }
}
