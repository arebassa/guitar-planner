import type { SuccessCriterion } from '../model/success-criterion.js'

export interface SuccessCriterionPlugin {
  readonly type: string
  validate(value: unknown): boolean
}

export interface SuccessCriterionTypeRegistry {
  register(plugin: SuccessCriterionPlugin): void
  validate(criterion: unknown): SuccessCriterion
}
