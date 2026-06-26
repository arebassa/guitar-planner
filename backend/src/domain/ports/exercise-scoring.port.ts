export interface CandidateExercise {
  readonly id: string
  readonly name: string
  readonly difficulty: number
  readonly bpm: number | null
  readonly manualPriority: 'low' | 'normal' | 'high' | null
  readonly acceptedVariation: {
    readonly id: string
    readonly name: string
    readonly difficulty: number | null
    readonly bpm: number | null
  } | null
  // Scoring history
  readonly daysSinceLastPractice: number | null
  readonly lastRating: number | null
  readonly practiceCount: number
  readonly hasUnmetCriteria: boolean
  readonly isRecentlyPracticed: boolean
  readonly physicalIntensity: number
  readonly isWarmup: boolean
  readonly accumulatedLoad: number
}

export interface ScoredCandidate {
  readonly candidate: CandidateExercise
  readonly score: number
  readonly inclusionReasonKey: string
}

export interface ExerciseScoringPort {
  score(candidate: CandidateExercise): ScoredCandidate
}
