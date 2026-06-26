export interface ScoringWeights {
  criterionFulfillment: number
  spacedRepetition: number
  rating: number
  executionFrequency: number
  difficultyFit: number
}

export interface ScoringConfig {
  weights: ScoringWeights
  spacedRepetitionIntervalDays: number
  manualPriorityMultipliers: {
    low: number
    normal: number
    high: number
  }
  varietyGateFactor: number
  varietyGateRecentCount: number
  targetDifficulty: number
  maxPhysicalLoad: number
  physicalLoadPenaltyFactor: number
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  weights: {
    criterionFulfillment: 30,
    spacedRepetition: 25,
    rating: 20,
    executionFrequency: 15,
    difficultyFit: 10,
  },
  spacedRepetitionIntervalDays: 7,
  manualPriorityMultipliers: {
    low: 0.5,
    normal: 1.0,
    high: 2.0,
  },
  varietyGateFactor: 0.1,
  varietyGateRecentCount: 3,
  targetDifficulty: 3,
  maxPhysicalLoad: 20,
  physicalLoadPenaltyFactor: 0.2,
}
