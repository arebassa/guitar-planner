export interface ExerciseTypePlugin {
  readonly typeId: string
  defaultPayload(): Record<string, unknown>
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin | undefined
}
