import type {
  SuccessCriterionDescriptor,
  SuccessCriterionPlugin,
} from '../../../domain/ports/success-criterion.port.js'

export class ChecklistCriterionPlugin implements SuccessCriterionPlugin {
  readonly type = 'checklist'

  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false
    const v = value as Record<string, unknown>
    return (
      v['version'] === 1 &&
      v['type'] === 'checklist' &&
      Array.isArray(v['items']) &&
      v['items'].length >= 1 &&
      v['items'].length <= 10 &&
      (v['items'] as unknown[]).every((item) => typeof item === 'string')
    )
  }

  describe(): SuccessCriterionDescriptor {
    return {
      schema: {
        type: 'object',
        required: ['version', 'type', 'items'],
        properties: {
          version: { const: 1 },
          type: { const: 'checklist' },
          items: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 10 },
        },
      },
      example: { version: 1, type: 'checklist', items: ['Relaxed wrist', 'Steady tempo'] },
    }
  }
}
