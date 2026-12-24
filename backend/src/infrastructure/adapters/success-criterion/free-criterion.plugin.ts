import type {
  SuccessCriterionDescriptor,
  SuccessCriterionPlugin,
} from '../../../domain/ports/success-criterion.port.js'

export class FreeCriterionPlugin implements SuccessCriterionPlugin {
  readonly type = 'free'

  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false
    const v = value as Record<string, unknown>
    return (
      v['version'] === 1 &&
      v['type'] === 'free' &&
      (v['content'] === null || typeof v['content'] === 'string')
    )
  }

  describe(): SuccessCriterionDescriptor {
    return {
      schema: {
        type: 'object',
        required: ['version', 'type', 'content'],
        properties: {
          version: { const: 1 },
          type: { const: 'free' },
          content: { type: ['string', 'null'], description: 'Rich text (HTML)' },
        },
      },
      example: { version: 1, type: 'free', content: '<p>Sounds clean</p>' },
    }
  }
}
