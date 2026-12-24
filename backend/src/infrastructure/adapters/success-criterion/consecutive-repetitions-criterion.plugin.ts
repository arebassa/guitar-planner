import type {
  SuccessCriterionDescriptor,
  SuccessCriterionPlugin,
} from '../../../domain/ports/success-criterion.port.js'

export class ConsecutiveRepetitionsCriterionPlugin implements SuccessCriterionPlugin {
  readonly type = 'consecutive_repetitions'

  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false
    const v = value as Record<string, unknown>
    return (
      v['version'] === 1 &&
      v['type'] === 'consecutive_repetitions' &&
      typeof v['count'] === 'number' &&
      (v['count'] as number) >= 1 &&
      (v['count'] as number) <= 100
    )
  }

  describe(): SuccessCriterionDescriptor {
    return {
      schema: {
        type: 'object',
        required: ['version', 'type', 'count'],
        properties: {
          version: { const: 1 },
          type: { const: 'consecutive_repetitions' },
          count: { type: 'number', minimum: 1, maximum: 100 },
        },
      },
      example: { version: 1, type: 'consecutive_repetitions', count: 5 },
    }
  }
}
