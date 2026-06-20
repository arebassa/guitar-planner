import type { TipSelectorPort } from '../../../domain/ports/tip-selector.port.js'
import type { Tip } from '../../../domain/model/tip.entity.js'

export class WeightedRandomTipSelector implements TipSelectorPort {
  select(tips: Tip[]): Tip | null {
    const active = tips.filter((t) => t.active)
    if (active.length === 0) return null

    const weights = active.map((t) => t.weight / (t.timesShown + 1))
    const total = weights.reduce((s, w) => s + w, 0)

    let rnd = Math.random() * total
    for (let i = 0; i < active.length; i++) {
      rnd -= weights[i]
      if (rnd <= 0) return active[i]
    }
    return active[active.length - 1]
  }
}
