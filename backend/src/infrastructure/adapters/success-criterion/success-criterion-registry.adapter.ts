import type { SuccessCriterion } from '../../../domain/model/success-criterion.js'
import type {
  SuccessCriterionPlugin,
  SuccessCriterionTypeRegistry,
} from '../../../domain/ports/success-criterion.port.js'

export class SuccessCriterionRegistryAdapter implements SuccessCriterionTypeRegistry {
  private readonly plugins = new Map<string, SuccessCriterionPlugin>()

  register(plugin: SuccessCriterionPlugin): void {
    this.plugins.set(plugin.type, plugin)
  }

  list(): SuccessCriterionPlugin[] {
    return [...this.plugins.values()]
  }

  validate(criterion: unknown): SuccessCriterion {
    if (!criterion || typeof criterion !== 'object') {
      throw Object.assign(new Error('Invalid success criterion: must be an object'), {
        status: 422,
      })
    }
    const c = criterion as Record<string, unknown>
    if (typeof c['type'] !== 'string') {
      throw Object.assign(new Error('Invalid success criterion: missing type'), { status: 422 })
    }
    const plugin = this.plugins.get(c['type'])
    if (!plugin) {
      throw Object.assign(new Error(`Unknown success criterion type: "${c['type']}"`), {
        status: 422,
      })
    }
    if (!plugin.validate(criterion)) {
      throw Object.assign(new Error(`Invalid success criterion for type "${c['type']}"`), {
        status: 422,
      })
    }
    return criterion as SuccessCriterion
  }
}
