import type { SuccessCriterion } from '../model/success-criterion.js'

export interface SuccessCriterionDescriptor {
  readonly schema: Record<string, unknown>
  readonly example: SuccessCriterion
}

export interface SuccessCriterionPlugin {
  readonly type: string
  validate(value: unknown): boolean
  describe(): SuccessCriterionDescriptor
}

export interface SuccessCriterionTypeRegistry {
  register(plugin: SuccessCriterionPlugin): void
  validate(criterion: unknown): SuccessCriterion
  list(): SuccessCriterionPlugin[]
}
