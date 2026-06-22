import type { SuccessCriterionPlugin } from '../../../domain/ports/success-criterion.port.js'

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
}
