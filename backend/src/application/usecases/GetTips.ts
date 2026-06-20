import type { TipRepository } from '../../domain/ports/tip.repository.js'
import type { Tip } from '../../domain/model/tip.entity.js'

export class GetTips {
  constructor(private readonly repo: TipRepository) {}

  async execute(): Promise<Tip[]> {
    return this.repo.findAll()
  }
}
