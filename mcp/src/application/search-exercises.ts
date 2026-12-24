import type { Exercise, GuitarPlannerGateway } from '../domain/ports/guitar-planner.gateway.js'

export interface SearchExercisesInput {
  query?: string
  type?: string
  categoryId?: string
  limit: number
}

export type ExerciseSummary = Pick<
  Exercise,
  'id' | 'name' | 'type' | 'difficulty' | 'bpm' | 'source'
> & { categories: { id: string; name: string }[] }

export async function searchExercises(
  gateway: GuitarPlannerGateway,
  { query, type, categoryId, limit }: SearchExercisesInput,
): Promise<{ total: number; exercises: ExerciseSummary[] }> {
  const needle = query?.trim().toLowerCase()
  const matches = (await gateway.listExercises({ categoryId })).filter(
    (e) => (!type || e.type === type) && (!needle || e.name.toLowerCase().includes(needle)),
  )
  return {
    total: matches.length,
    exercises: matches.slice(0, limit).map((e) => ({
      id: e.id,
      name: e.name,
      type: e.type,
      difficulty: e.difficulty,
      bpm: e.bpm,
      source: e.source,
      categories: e.categories.map((c) => ({ id: c.id, name: c.name })),
    })),
  }
}
