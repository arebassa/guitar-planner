import type { SuccessCriterionPlugin } from '../../../domain/ports/success-criterion.port.js'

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
}
