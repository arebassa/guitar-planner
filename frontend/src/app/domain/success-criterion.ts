export interface FreeCriterion {
  version: 1
  type: 'free'
  content: string | null
}

export interface BpmTargetCriterion {
  version: 1
  type: 'bpm_target'
  bpm: number
}

export interface RepetitionsCriterion {
  version: 1
  type: 'repetitions'
  count: number
}

export interface ConsecutiveRepetitionsCriterion {
  version: 1
  type: 'consecutive_repetitions'
  count: number
}

export interface ChecklistCriterion {
  version: 1
  type: 'checklist'
  items: string[]
}

export type SuccessCriterion =
  | FreeCriterion
  | BpmTargetCriterion
  | RepetitionsCriterion
  | ConsecutiveRepetitionsCriterion
  | ChecklistCriterion

export type CriterionType = SuccessCriterion['type']
