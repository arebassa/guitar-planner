import {
  overridesSchema,
  type OverridableConfig,
} from '../../../domain/model/overridable-config.js'
import type { ExerciseTypeDescriptor } from '../../../domain/ports/exercise-type.port.js'
import { object, version } from './json-schema.js'

/** Publishes where a type accepts `overrides` (ADR-0080). */
export function withOverrides(
  definition: OverridableConfig,
  descriptor: ExerciseTypeDescriptor,
  { variationOnly = false } = {},
): ExerciseTypeDescriptor {
  const overrides = overridesSchema(definition)
  const schema = descriptor.payloadSchema as { properties: Record<string, unknown> }
  return {
    ...descriptor,
    ...(!variationOnly && {
      payloadSchema: { ...schema, properties: { ...schema.properties, overrides } },
    }),
    variationPayloadSchema: object(['version', 'overrides'], { version: version(1), overrides }),
  }
}
