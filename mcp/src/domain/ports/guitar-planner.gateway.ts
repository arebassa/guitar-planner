/** Output port over the Guitar Planner REST API (ADR-0078). Creates, never edits or deletes. */
export interface GuitarPlannerGateway {
  listExerciseTypes(): Promise<ExerciseTypeSummary[]>
  getExerciseType(type: string): Promise<ExerciseTypeDetail>
  listExercises(filters: { categoryId?: string }): Promise<Exercise[]>
  getExercise(id: string): Promise<Exercise>
  listVariations(exerciseId: string): Promise<Variation[]>
  listAnswers(query: AnswerQuery): Promise<Record<string, unknown>>
  getFretboardStats(query: StatsQuery): Promise<Record<string, unknown>>
  listFretboardPresets(): Promise<FretboardPreset[]>
  createFretboardPreset(body: NewContent): Promise<FretboardPreset>
  /** Positions and settings of a fretboard configuration nobody has saved. */
  previewFretboard(body: Record<string, unknown>): Promise<Record<string, unknown>>
  /** What a Practice generated now would freeze. */
  getEffectiveConfig(exerciseId: string, variationId?: string): Promise<EffectiveConfig>
  listCategories(): Promise<Category[]>
  listStrummingPatterns(): Promise<StrummingPattern[]>
  listTemplates(): Promise<Template[]>
  getTemplate(id: string): Promise<Template>
  getVariation(exerciseId: string, variationId: string): Promise<Variation>
  getPractice(id: string): Promise<PracticeRecord>
  /** Completed and partially completed Practices, most recent first. */
  getPracticeHistory(page: number, pageSize: number): Promise<PracticeHistory>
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

export interface AnswerQuery {
  practiceId?: string
  exerciseId?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

export interface StatsQuery {
  exerciseId?: string
  from?: string
  to?: string
  mode?: string
  strings?: string
  fretFrom?: number
  fretTo?: number
  note?: string
  minSample?: number
  minAccuracy?: number
  slowMs?: number
}

export interface FretboardPreset {
  id: string
  kind: 'zone' | 'practice'
  name: string
  [field: string]: unknown
}

export interface EffectiveConfig {
  type: string
  overridable: boolean
  config: Record<string, unknown>
  /** Per field: library, exercise or variation. */
  sources: Record<string, string> | null
  /** chord_progression: each appearance with its duration and start, pattern and tempo. */
  progression?: Record<string, unknown>
}

export interface Practice {
  id: string
  templateId: string | null
  [field: string]: unknown
}

/** A Practice with its frozen configuration and what was recorded; dates are ISO strings. */
export interface PracticeRecord extends Practice {
  snapshotTemplateName: string | null
  state: string
  scheduledDate: string | null
  label: string | null
  startedAt: string | null
  completedAt: string | null
  overallRating: number | null
  notes: string | null
  totalDurationMinutes: number
  effectivePracticeDuration?: number
  plannedExercises: PlannedExerciseRecord[]
}

export interface PlannedExerciseRecord {
  id: string
  order: number
  state: string
  exerciseId: string | null
  variationId: string | null
  plannedDurationSeconds: number
  plannedDurationMode: string
  snapshotExerciseName: string
  snapshotExerciseType: string | null
  snapshotDifficulty: number
  snapshotBpm: number | null
  snapshotVariationName: string | null
  snapshotMetronomePresetId: string | null
  snapshotSuccessCriteria: Record<string, unknown> | null
  snapshotPayload: Record<string, unknown> | null
  execution: ExecutionRecord | null
}

export interface ExecutionRecord {
  rating: number
  actualBpm: number | null
  criteriaMet: boolean | null
  notes: string | null
  durationSeconds: number | null
  checklistResults: { text: string; met: boolean }[] | null
  createdAt: string
}

export interface PracticeHistory {
  items: PracticeRecord[]
  total: number
  page: number
  pageSize: number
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
  'chord_progression',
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

export type GatewayErrorCode =
  | 'api_unreachable'
  | 'not_found'
  | 'invalid_data'
  | 'conflict'
  | 'api_error'

export class GatewayError extends Error {
  constructor(
    readonly code: GatewayErrorCode,
    message: string,
  ) {
    super(message)
  }
}
