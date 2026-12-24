import type {
  SuccessCriterionDescriptor,
  SuccessCriterionPlugin,
} from '../../../domain/ports/success-criterion.port.js'

export class BpmTargetCriterionPlugin implements SuccessCriterionPlugin {
  readonly type = 'bpm_target'

  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false
    const v = value as Record<string, unknown>
    return (
      v['version'] === 1 &&
      v['type'] === 'bpm_target' &&
      typeof v['bpm'] === 'number' &&
      (v['bpm'] as number) >= 20 &&
      (v['bpm'] as number) <= 300
    )
  }

  describe(): SuccessCriterionDescriptor {
    return {
      schema: {
        type: 'object',
        required: ['version', 'type', 'bpm'],
        properties: {
          version: { const: 1 },
          type: { const: 'bpm_target' },
          bpm: { type: 'number', minimum: 20, maximum: 300 },
        },
      },
      example: { version: 1, type: 'bpm_target', bpm: 90 },
    }
  }
}
