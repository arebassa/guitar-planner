import { describe, it, expect } from 'vitest'
import { WeightedScoringAdapter } from '../infrastructure/adapters/scoring/weighted-scoring.adapter.js'
import { DEFAULT_SCORING_CONFIG } from '../infrastructure/adapters/scoring/ScoringConfig.js'
import type { CandidateExercise } from '../domain/ports/exercise-scoring.port.js'

const adapter = new WeightedScoringAdapter(DEFAULT_SCORING_CONFIG)

const base: CandidateExercise = {
  id: 'ex-1',
  name: 'Escala mayor',
  difficulty: 3,
  bpm: null,
  manualPriority: 'normal',
  acceptedVariation: null,
  daysSinceLastPractice: 7,
  lastRating: 3,
  practiceCount: 2,
  hasUnmetCriteria: false,
  isRecentlyPracticed: false,
  physicalIntensity: 3,
  isWarmup: false,
  accumulatedLoad: 0,
}

describe('WeightedScoringAdapter', () => {
  it('scores higher when exercise has unmet criteria', () => {
    const withUnmet = { ...base, hasUnmetCriteria: true }
    expect(adapter.score(withUnmet).score).toBeGreaterThan(adapter.score(base).score)
  })

  it('scores higher when exercise has not been practiced recently (spaced repetition)', () => {
    const longAgo = { ...base, daysSinceLastPractice: 14 }
    const recent = { ...base, daysSinceLastPractice: 1 }
    expect(adapter.score(longAgo).score).toBeGreaterThan(adapter.score(recent).score)
  })

  it('scores higher for exercise never practiced over one practiced today', () => {
    const neverPracticed = { ...base, daysSinceLastPractice: null, practiceCount: 0 }
    const recentlyPracticed = { ...base, daysSinceLastPractice: 0 }
    expect(adapter.score(neverPracticed).score).toBeGreaterThan(
      adapter.score(recentlyPracticed).score,
    )
  })

  it('scores higher when last rating is low (needs improvement)', () => {
    const poor = { ...base, lastRating: 1 }
    const great = { ...base, lastRating: 5 }
    expect(adapter.score(poor).score).toBeGreaterThan(adapter.score(great).score)
  })

  it('scores higher for exercises practiced less frequently', () => {
    const rare = { ...base, practiceCount: 0 }
    const frequent = { ...base, practiceCount: 20 }
    expect(adapter.score(rare).score).toBeGreaterThan(adapter.score(frequent).score)
  })

  it('scores higher for exercises closer to target difficulty', () => {
    const perfect = { ...base, difficulty: DEFAULT_SCORING_CONFIG.targetDifficulty }
    const far = { ...base, difficulty: 1 }
    expect(adapter.score(perfect).score).toBeGreaterThan(adapter.score(far).score)
  })

  it('multiplies score by high manual priority multiplier', () => {
    const high = { ...base, manualPriority: 'high' as const }
    const normal = { ...base, manualPriority: 'normal' as const }
    expect(adapter.score(high).score).toBeGreaterThan(adapter.score(normal).score)
  })

  it('reduces score with variety gate for recently practiced exercises', () => {
    const fresh = { ...base, isRecentlyPracticed: false }
    const repeat = { ...base, isRecentlyPracticed: true }
    expect(adapter.score(fresh).score).toBeGreaterThan(adapter.score(repeat).score)
  })

  it('returns high_manual_priority as inclusion reason when priority is high', () => {
    const high = { ...base, manualPriority: 'high' as const }
    expect(adapter.score(high).inclusionReasonKey).toBe('high_manual_priority')
  })

  it('returns unmet_criterion as inclusion reason when criteria unmet dominates', () => {
    const candidate = {
      ...base,
      hasUnmetCriteria: true,
      daysSinceLastPractice: 0,
      lastRating: 5,
      practiceCount: 100,
    }
    expect(adapter.score(candidate).inclusionReasonKey).toBe('unmet_criterion')
  })
})
