import type { SuccessCriterionPlugin } from '../../../domain/ports/success-criterion.port.js'

export class RepetitionsCriterionPlugin implements SuccessCriterionPlugin {
  readonly type = 'repetitions'

  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false
    const v = value as Record<string, unknown>
    return (
      v['version'] === 1 &&
      v['type'] === 'repetitions' &&
      typeof v['count'] === 'number' &&
      (v['count'] as number) >= 1 &&
      (v['count'] as number) <= 100
    )
  }
}
