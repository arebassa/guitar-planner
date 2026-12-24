import type { ExerciseTypeRegistry } from '../../domain/ports/exercise-type.port.js'

export interface ExerciseTypeSummary {
  type: string
  description: string
  creatable: boolean
  payloadRequired: boolean
  unavailableReason?: string
}

export class GetExerciseTypes {
  constructor(private readonly registry: ExerciseTypeRegistry) {}

  execute(): ExerciseTypeSummary[] {
    return this.registry.list().map((plugin) => {
      const { description, payloadRequired, unavailableReason } = plugin.describe()
      return {
        type: plugin.typeId,
        description,
        creatable: !unavailableReason,
        payloadRequired,
        unavailableReason,
      }
    })
  }
}
