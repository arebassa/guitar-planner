import type {
  ExerciseScoringPort,
  CandidateExercise,
  ScoredCandidate,
} from '../../../domain/ports/exercise-scoring.port.js'
import type { ScoringConfig } from './ScoringConfig.js'

export class WeightedScoringAdapter implements ExerciseScoringPort {
  constructor(private readonly config: ScoringConfig) {}

  score(candidate: CandidateExercise): ScoredCandidate {
    const c = this.config

    // Each factor produces a 0–100 component score
    const criterionScore = candidate.hasUnmetCriteria ? 100 : 0

    const spacedScore =
      candidate.daysSinceLastPractice === null
        ? 100
        : Math.min(100, (candidate.daysSinceLastPractice / c.spacedRepetitionIntervalDays) * 100)

    const ratingScore = candidate.lastRating === null ? 50 : ((5 - candidate.lastRating) / 4) * 100

    const frequencyScore = 100 / (candidate.practiceCount + 1)

    const diffFit = Math.abs(candidate.difficulty - c.targetDifficulty)
    const difficultyScore = Math.max(0, 100 - diffFit * 25)

    // Weighted sum — weights sum to 100, so rawScore is 0–100
    const w = c.weights
    const rawScore =
      (criterionScore * w.criterionFulfillment +
        spacedScore * w.spacedRepetition +
        ratingScore * w.rating +
        frequencyScore * w.executionFrequency +
        difficultyScore * w.difficultyFit) /
      100

    const priorityKey = (candidate.manualPriority ?? 'normal') as 'low' | 'normal' | 'high'
    const priorityMultiplier = c.manualPriorityMultipliers[priorityKey]
    const varietyMultiplier = candidate.isRecentlyPracticed ? c.varietyGateFactor : 1

    // Apply penalty when adding this exercise would exceed the session physical load budget.
    // Zero-intensity exercises (ear training, theory) are excluded from the budget entirely.
    const wouldExceedBudget =
      candidate.physicalIntensity > 0 &&
      candidate.accumulatedLoad + candidate.physicalIntensity > c.maxPhysicalLoad
    const loadMultiplier = wouldExceedBudget ? c.physicalLoadPenaltyFactor : 1

    const score = rawScore * priorityMultiplier * varietyMultiplier * loadMultiplier

    return {
      candidate,
      score,
      inclusionReasonKey: this.dominantReason(
        candidate,
        criterionScore,
        spacedScore,
        ratingScore,
        difficultyScore,
        w,
      ),
    }
  }

  private dominantReason(
    candidate: CandidateExercise,
    criterionScore: number,
    spacedScore: number,
    ratingScore: number,
    difficultyScore: number,
    w: ScoringConfig['weights'],
  ): string {
    if (candidate.manualPriority === 'high') return 'high_manual_priority'
    if (candidate.isRecentlyPracticed) return 'variety'

    const contributions = [
      { key: 'unmet_criterion', value: criterionScore * w.criterionFulfillment },
      { key: 'low_recent_practice', value: spacedScore * w.spacedRepetition },
      { key: 'low_performance', value: ratingScore * w.rating },
      { key: 'appropriate_difficulty', value: difficultyScore * w.difficultyFit },
    ]

    return contributions.sort((a, b) => b.value - a.value)[0].key
  }
}
