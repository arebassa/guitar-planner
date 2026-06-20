import type { TipRepository } from '../../domain/ports/tip.repository.js'
import type { TipSelectorPort } from '../../domain/ports/tip-selector.port.js'
import type { Tip } from '../../domain/model/tip.entity.js'

export type TipContext = 'dashboard' | 'practice_start'

export class GetNextTip {
  constructor(
    private readonly repo: TipRepository,
    private readonly selector: TipSelectorPort,
  ) {}

  async execute(context: TipContext, categoryId?: string | null): Promise<Tip | null> {
    const candidates =
      context === 'practice_start'
        ? await this.repo.findActive(categoryId)
        : await this.repo.findActive()

    const tip = this.selector.select(candidates)
    if (!tip) return null

    return this.repo.recordShown(tip.id)
  }
}
