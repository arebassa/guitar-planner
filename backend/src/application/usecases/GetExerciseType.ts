import type { ExerciseTypeRegistry } from '../../domain/ports/exercise-type.port.js'
import type { SuccessCriterionTypeRegistry } from '../../domain/ports/success-criterion.port.js'

export class GetExerciseType {
  constructor(
    private readonly registry: ExerciseTypeRegistry,
    private readonly criteria: SuccessCriterionTypeRegistry,
  ) {}

  execute(type: string) {
    const plugin = this.registry.list().find((p) => p.typeId === type)
    if (!plugin) {
      throw Object.assign(new Error(`Unknown exercise type: "${type}"`), { status: 404 })
    }
    const descriptor = plugin.describe()
    return {
      type,
      ...descriptor,
      creatable: !descriptor.unavailableReason,
      defaultPayload: plugin.defaultPayload(),
      successCriteria: this.criteria.list().map((c) => ({ type: c.type, ...c.describe() })),
    }
  }
}
