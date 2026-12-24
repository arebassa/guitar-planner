import {
  GatewayError,
  type Category,
  type Exercise,
  type ExerciseTypeDetail,
  type ExerciseTypeSummary,
  type GuitarPlannerGateway,
  type StrummingPattern,
  type Template,
  type Variation,
} from '../../domain/ports/guitar-planner.gateway.js'

export class HttpGuitarPlannerGateway implements GuitarPlannerGateway {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs = 10_000,
  ) {}

  listExerciseTypes(): Promise<ExerciseTypeSummary[]> {
    return this.get('/exercise-types')
  }

  getExerciseType(type: string): Promise<ExerciseTypeDetail> {
    return this.get(`/exercise-types/${encodeURIComponent(type)}`)
  }

  listExercises({ categoryId }: { categoryId?: string }): Promise<Exercise[]> {
    const query = categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : ''
    return this.get(`/exercises${query}`)
  }

  getExercise(id: string): Promise<Exercise> {
    return this.get(`/exercises/${encodeURIComponent(id)}`)
  }

  listVariations(exerciseId: string): Promise<Variation[]> {
    return this.get(`/exercises/${encodeURIComponent(exerciseId)}/variations`)
  }

  listCategories(): Promise<Category[]> {
    return this.get('/categories')
  }

  listStrummingPatterns(): Promise<StrummingPattern[]> {
    return this.get('/library/strumming-patterns')
  }

  listTemplates(): Promise<Template[]> {
    return this.get('/templates')
  }

  getTemplate(id: string): Promise<Template> {
    return this.get(`/templates/${encodeURIComponent(id)}`)
  }

  private async get<T>(path: string): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      })
    } catch {
      throw new GatewayError(
        'api_unreachable',
        `Cannot reach the Guitar Planner API at ${this.baseUrl}. Check that the application is running (docker compose up).`,
      )
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null
      const detail = typeof body?.error === 'string' ? body.error : response.statusText
      throw new GatewayError(
        response.status === 404 ? 'not_found' : 'api_error',
        `Guitar Planner API answered ${response.status}: ${detail}`,
      )
    }
    return (await response.json()) as T
  }
}
