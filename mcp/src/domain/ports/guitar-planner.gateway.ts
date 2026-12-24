/** Output port over the Guitar Planner REST API (ADR-0078). Read only for now. */
export interface GuitarPlannerGateway {
  listExercises(filters: { categoryId?: string }): Promise<Exercise[]>
  getExercise(id: string): Promise<Exercise>
  listVariations(exerciseId: string): Promise<Variation[]>
  listCategories(): Promise<Category[]>
  listStrummingPatterns(): Promise<StrummingPattern[]>
  listTemplates(): Promise<Template[]>
  getTemplate(id: string): Promise<Template>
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

export type GatewayErrorCode = 'api_unreachable' | 'not_found' | 'api_error'

export class GatewayError extends Error {
  constructor(
    readonly code: GatewayErrorCode,
    message: string,
  ) {
    super(message)
  }
}
