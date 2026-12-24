import type {
  ExerciseTypePlugin,
  ExerciseTypeRegistry,
} from '../../../domain/ports/exercise-type.port.js'

export class ExerciseTypeRegistryAdapter implements ExerciseTypeRegistry {
  private readonly plugins = new Map<string, ExerciseTypePlugin>()

  register(plugin: ExerciseTypePlugin): void {
    this.plugins.set(plugin.typeId, plugin)
  }

  list(): ExerciseTypePlugin[] {
    return [...this.plugins.values()]
  }

  resolve(typeId: string): ExerciseTypePlugin {
    const plugin = this.plugins.get(typeId)
    if (!plugin)
      throw Object.assign(new Error(`Unknown exercise type: "${typeId}"`), { status: 422 })
    return plugin
  }
}
