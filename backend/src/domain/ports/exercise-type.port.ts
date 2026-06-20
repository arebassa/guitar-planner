export interface ExerciseTypePlugin {
  readonly typeId: string
  validatePayload(payload: unknown): void
  defaultPayload(): Record<string, unknown>
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin
}
