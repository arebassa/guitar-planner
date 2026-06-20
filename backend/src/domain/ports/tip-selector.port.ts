import type { Tip } from '../model/tip.entity.js'

export interface TipSelectorPort {
  select(tips: Tip[]): Tip | null
}
