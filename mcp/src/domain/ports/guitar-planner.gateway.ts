/** Output port over the Guitar Planner REST API (ADR-0078). Creates, never edits or deletes. */
export interface GuitarPlannerGateway {
  listExerciseTypes(): Promise<ExerciseTypeSummary[]>
  getExerciseType(type: string): Promise<ExerciseTypeDetail>
  listExercises(filters: { categoryId?: string }): Promise<Exercise[]>
  getExercise(id: string): Promise<Exercise>
  listVariations(exerciseId: string): Promise<Variation[]>
  listCategories(): Promise<Category[]>
  listStrummingPatterns(): Promise<StrummingPattern[]>
  listTemplates(): Promise<Template[]>
  getTemplate(id: string): Promise<Template>
  listLibraryItems(kind: LibraryKind, filters: LibraryFilters): Promise<unknown[]>
  createExercise(body: NewContent): Promise<Exercise>
  createVariation(exerciseId: string, body: NewContent): Promise<Variation>
  createStrummingPattern(body: NewContent): Promise<StrummingPattern>
  createTemplate(body: NewContent): Promise<Template>
  getBlockWarnings(templateId: string): Promise<BlockWarning[]>
  /** Practices scheduled on `date`; without it, those not finished yet. */
  listPractices(date?: string): Promise<Practice[]>
  /** Generates a Practice from the template and schedules it in one request. */
  schedulePractice(slot: ScheduleSlot): Promise<Practice>
}

export interface Practice {
  id: string
  templateId: string | null
  [field: string]: unknown
}

export interface ScheduleSlot {
  date: string
  templateId: string
  label?: string
}

export interface BlockWarning {
  kind: 'category' | 'pinned'
  blockId: string
  [field: string]: unknown
}

export const LIBRARY_KINDS = [
  'fretboard_drill',
  'sweep_drill',
  'degrees_drill',
  'spiderwalk_drill',
  'triad_shape_drill',
  'triad_drill',
  'scale',
  'chord',
  'chord_fingering',
  'metronome_preset',
  'repertoire_status',
] as const
export type LibraryKind = (typeof LIBRARY_KINDS)[number]

export interface LibraryFilters {
  query?: string
  chordId?: string
}

/** Body of a creation; the backend validates it. */
export interface NewContent {
  name: string
  source: 'assistant'
  [field: string]: unknown
}

export type ContentSource = 'seed' | 'user' | 'assistant'

/** Only the fields the tools rely on; the rest of the API response is passed through. */
export interface Exercise {
  id: string
  name: string
  type: string
  difficulty: number
  bpm: number | null
  source: ContentSource
  categories: { id: string; name: string }[]
  payload: Record<string, unknown>
  [field: string]: unknown
}

export interface Variation {
  id: string
  name: string
  source: ContentSource
  [field: string]: unknown
}

export interface Category {
  id: string
  name: string
  [field: string]: unknown
}

export interface StrummingPattern {
  id: string
  name: string
  source: ContentSource
  [field: string]: unknown
}

export interface Template {
  id: string
  name: string
  source: ContentSource
  [field: string]: unknown
}

export interface ExerciseTypeSummary {
  type: string
  creatable: boolean
  [field: string]: unknown
}

/** Schemas come from the backend: the MCP server holds none of its own. */
export interface ExerciseTypeDetail extends ExerciseTypeSummary {
  payloadSchema: Record<string, unknown>
}

export type GatewayErrorCode = 'api_unreachable' | 'not_found' | 'invalid_data' | 'api_error'

export class GatewayError extends Error {
  constructor(
    readonly code: GatewayErrorCode,
    message: string,
  ) {
    super(message)
  }
}
