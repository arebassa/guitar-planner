import { describe, it, expect } from 'vitest'
import { WeightedRandomTipSelector } from '../infrastructure/adapters/tips/weighted-random-tip-selector.js'
import type { Tip } from '../domain/model/tip.entity.js'

function makeTip(overrides: Partial<Tip> = {}): Tip {
  return {
    id: Math.random().toString(36).slice(2),
    content: 'A tip',
    categoryId: null,
    weight: 1.0,
    timesShown: 0,
    lastShown: null,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('WeightedRandomTipSelector', () => {
  const selector = new WeightedRandomTipSelector()

  it('returns null for empty list', () => {
    expect(selector.select([])).toBeNull()
  })

  it('never selects inactive tips', () => {
    const inactive = makeTip({ active: false })
    const active = makeTip({ active: true })
    const tips = [inactive, active]

    for (let i = 0; i < 50; i++) {
      const selected = selector.select(tips)
      expect(selected).not.toBeNull()
      expect(selected!.active).toBe(true)
    }
  })

  it('tip with timesShown=0 is selected more often than timesShown=5', () => {
    const fresh = makeTip({ id: 'fresh', timesShown: 0 })
    const stale = makeTip({ id: 'stale', timesShown: 5 })

    let freshCount = 0
    const RUNS = 1000
    for (let i = 0; i < RUNS; i++) {
      const selected = selector.select([fresh, stale])
      if (selected!.id === 'fresh') freshCount++
    }
    // fresh weight = 1/(0+1) = 1.0, stale weight = 1/(5+1) ≈ 0.167
    // fresh should win ~85% of the time
    expect(freshCount).toBeGreaterThan(700)
  })

  it('returns null when all tips are inactive', () => {
    const tips = [makeTip({ active: false }), makeTip({ active: false })]
    expect(selector.select(tips)).toBeNull()
  })
})
