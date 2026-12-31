import {
  GatewayError,
  type BlockWarning,
  type Practice,
  type PracticeHistory,
  type PracticeRecord,
  type ScheduleSlot,
  type GatewayErrorCode,
  type Category,
  type EffectiveConfig,
  type AnswerQuery,
  type StatsQuery,
  type FretboardPreset,
  type Exercise,
  type ExerciseTypeDetail,
  type ExerciseTypeSummary,
  type GuitarPlannerGateway,
  type LibraryFilters,
  type LibraryKind,
  type NewContent,
  type StrummingPattern,
  type Template,
  type Variation,
} from '../../domain/ports/guitar-planner.gateway.js'

const LIBRARY_PATHS: Record<Exclude<LibraryKind, 'chord' | 'chord_fingering'>, string> = {
  fretboard_drill: '/library/fretboard-drills',
  sweep_drill: '/library/sweep-drills',
  degrees_drill: '/library/degrees-drills',
  spiderwalk_drill: '/library/spiderwalk-drills',
  triad_shape_drill: '/library/triad-shape-drills',
  triad_drill: '/library/triad-drills',
  scale: '/library/scales',
  metronome_preset: '/metronome/presets',
  repertoire_status: '/catalogs/repertoire_status',
  chord_progression: '/library/chord-progressions',
}

function queryString(query: object): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  return params.toString()
}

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

  listAnswers(query: AnswerQuery): Promise<Record<string, unknown>> {
    return this.get(`/answers?${queryString(query)}`)
  }

  getFretboardStats(query: StatsQuery): Promise<Record<string, unknown>> {
    return this.get(`/answers/stats?${queryString(query)}`)
  }

  listFretboardPresets(): Promise<FretboardPreset[]> {
    return this.get('/fretboard/presets')
  }

  createFretboardPreset(body: NewContent): Promise<FretboardPreset> {
    return this.post('/fretboard/presets', body)
  }

  previewFretboard(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.post('/fretboard/preview', body)
  }

  getEffectiveConfig(exerciseId: string, variationId?: string): Promise<EffectiveConfig> {
    const query = variationId ? `?variationId=${encodeURIComponent(variationId)}` : ''
    return this.get(`/exercises/${encodeURIComponent(exerciseId)}/effective-config${query}`)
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

  listLibraryItems(kind: LibraryKind, { query, chordId }: LibraryFilters): Promise<unknown[]> {
    if (kind === 'chord') {
      return this.get(`/library/chords${query ? `?q=${encodeURIComponent(query)}` : ''}`)
    }
    if (kind === 'chord_fingering') {
      return this.get(`/library/chords/${encodeURIComponent(chordId ?? '')}/fingerings`)
    }
    return this.get(LIBRARY_PATHS[kind])
  }

  createExercise(body: NewContent): Promise<Exercise> {
    return this.post('/exercises', body)
  }

  createVariation(exerciseId: string, body: NewContent): Promise<Variation> {
    return this.post(`/exercises/${encodeURIComponent(exerciseId)}/variations`, body)
  }

  createStrummingPattern(body: NewContent): Promise<StrummingPattern> {
    return this.post('/library/strumming-patterns', body)
  }

  createTemplate(body: NewContent): Promise<Template> {
    return this.post('/templates', body)
  }

  getBlockWarnings(templateId: string): Promise<BlockWarning[]> {
    return this.get(`/templates/${encodeURIComponent(templateId)}/block-warnings`)
  }

  getVariation(exerciseId: string, variationId: string): Promise<Variation> {
    return this.get(
      `/exercises/${encodeURIComponent(exerciseId)}/variations/${encodeURIComponent(variationId)}`,
    )
  }

  getPractice(id: string): Promise<PracticeRecord> {
    return this.get(`/practices/${encodeURIComponent(id)}`)
  }

  getPracticeHistory(page: number, pageSize: number): Promise<PracticeHistory> {
    return this.get(`/practices?status=history&page=${page}&pageSize=${pageSize}`)
  }

  listPractices(date?: string): Promise<Practice[]> {
    return this.get(date ? `/practices?date=${encodeURIComponent(date)}` : '/practices')
  }

  async schedulePractice(slot: ScheduleSlot): Promise<Practice> {
    const [practice] = await this.post<Practice[]>('/practices/bulk-generate', { slots: [slot] })
    return practice!
  }

  private get<T>(path: string): Promise<T> {
    return this.request(path)
  }

  private post<T>(path: string, body: unknown): Promise<T> {
    return this.request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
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
        errorCode(response.status),
        `Guitar Planner API answered ${response.status}: ${detail}`,
      )
    }
    return (await response.json()) as T
  }
}

function errorCode(status: number): GatewayErrorCode {
  if (status === 404) return 'not_found'
  return status === 400 || status === 422 ? 'invalid_data' : 'api_error'
}
