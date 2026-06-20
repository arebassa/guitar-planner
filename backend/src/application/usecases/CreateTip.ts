import type { TipRepository, CreateTipData } from '../../domain/ports/tip.repository.js'
import type { Tip } from '../../domain/model/tip.entity.js'

export class CreateTip {
  constructor(private readonly repo: TipRepository) {}

  async execute(data: CreateTipData): Promise<Tip> {
    if (!data.content?.trim()) {
      throw Object.assign(new Error('Tip content is required'), { status: 400 })
    }
    return this.repo.create(data)
  }
}
