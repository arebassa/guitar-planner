export const SUCCESS_CRITERION_TYPE = {
  FREE: 'free',
  BPM_TARGET: 'bpm_target',
  REPETITIONS: 'repetitions',
  CONSECUTIVE_REPETITIONS: 'consecutive_repetitions',
  CHECKLIST: 'checklist',
} as const

export type SuccessCriterionType =
  (typeof SUCCESS_CRITERION_TYPE)[keyof typeof SUCCESS_CRITERION_TYPE]

export interface FreeCriterion {
  readonly version: 1
  readonly type: 'free'
  readonly content: string | null
}

export interface BpmTargetCriterion {
  readonly version: 1
  readonly type: 'bpm_target'
  readonly bpm: number
}

export interface RepetitionsCriterion {
  readonly version: 1
  readonly type: 'repetitions'
  readonly count: number
}

export interface ConsecutiveRepetitionsCriterion {
  readonly version: 1
  readonly type: 'consecutive_repetitions'
  readonly count: number
}

export interface ChecklistCriterion {
  readonly version: 1
  readonly type: 'checklist'
  readonly items: string[]
}

export type SuccessCriterion =
  | FreeCriterion
  | BpmTargetCriterion
  | RepetitionsCriterion
  | ConsecutiveRepetitionsCriterion
  | ChecklistCriterion
