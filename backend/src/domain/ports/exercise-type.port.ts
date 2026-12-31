export type LibraryKind =
  | 'chord'
  | 'chord_fingering'
  | 'scale'
  | 'scale_fingering'
  | 'strumming_pattern'
  | 'fretboard_drill'
  | 'sweep_drill'
  | 'degrees_drill'
  | 'spiderwalk_drill'
  | 'triad_shape_drill'
  | 'triad_drill'

/** A payload field that holds the id of a library item. `[]` walks an array. */
export interface LibraryReference {
  readonly path: string
  readonly kind: LibraryKind
  /** Path of the id that must own this one, e.g. the chord of a fingering. */
  readonly parentPath?: string
}

/** What a client needs to build a valid payload of one type (ADR-0079). */
export interface ExerciseTypeDescriptor {
  readonly description: string
  /** JSON Schema of the payload. */
  readonly payloadSchema: Record<string, unknown>
  readonly example: Record<string, unknown>
  /** A second shape of the same type, when it has one. */
  readonly alternativeExample?: Record<string, unknown>
  /** JSON Schema of a Variation payload, when the type takes one. */
  readonly variationPayloadSchema?: Record<string, unknown>
  /** `false` when `defaultPayload()` is already a usable configuration. */
  readonly payloadRequired: boolean
  readonly references: readonly LibraryReference[]
  /** Set when the type cannot be created without uploading a file. */
  readonly unavailableReason?: string
}

export interface ExerciseTypePlugin {
  readonly typeId: string
  validatePayload(payload: unknown): void
  /** Fills what the client may omit. Such a type is also validated on every edit. */
  normalizePayload?(payload: Record<string, unknown>): Record<string, unknown>
  defaultPayload(): Record<string, unknown>
  describe(): ExerciseTypeDescriptor
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin
  list(): ExerciseTypePlugin[]
}
