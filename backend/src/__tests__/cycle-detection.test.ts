import { describe, it, expect } from 'vitest'
import { wouldCreateCycle, type CategoryNode } from '../domain/services/cycle-detection.service.js'

const categories: CategoryNode[] = [
  { id: 'root',   parentId: null  },
  { id: 'child',  parentId: 'root' },
  { id: 'grand',  parentId: 'child' },
]

describe('wouldCreateCycle', () => {
  it('returns false when proposedParentId is null', () => {
    expect(wouldCreateCycle('root', null, categories)).toBe(false)
  })

  it('returns false when assigning a valid parent (no cycle)', () => {
    expect(wouldCreateCycle('grand', 'root', categories)).toBe(false)
  })

  it('returns true when category is set as its own parent', () => {
    expect(wouldCreateCycle('root', 'root', categories)).toBe(true)
  })

  it('returns true when proposed parent is a descendant (transitive cycle)', () => {
    // setting root's parent to grand would create: root → child → grand → root
    expect(wouldCreateCycle('root', 'grand', categories)).toBe(true)
  })

  it('returns true for direct child as parent', () => {
    expect(wouldCreateCycle('root', 'child', categories)).toBe(true)
  })
})
