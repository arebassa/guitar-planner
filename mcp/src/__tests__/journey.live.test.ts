import { describe, it, expect } from 'vitest'
import { connectOverStdio, callText } from './stdio-client.js'

const API = process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000'

/*
 * The whole MVP: read, create, pin, schedule, play and read the results. A
 * played Practice cannot be deleted, so it only runs against a disposable API.
 */
const disposable = process.env['GUITAR_PLANNER_DISPOSABLE_API'] === 'true'

/** What the user does in the app, which the MCP server has no tools for. */
async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method,
    ...(body !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`)
  return (response.status === 204 ? null : await response.json()) as T
}

describe.skipIf(!disposable)('MCP server over a whole practice', () => {
  it('prescribes a practice and reads its results', async () => {
    const stamp = Date.now()
    const client = await connectOverStdio(API)
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      JSON.parse(await callText(client, name, args))
    try {
      const category = await api<{ id: string }>('POST', '/categories', {
        name: `Journey ${stamp}`,
        type: 'exercise',
      })
      const { item: exercise } = await call('create_exercise', {
        name: `Journey exercise ${stamp}`,
        type: 'free',
        difficulty: 2,
        categoryIds: [category.id],
        successCriteria: { version: 1, type: 'checklist', items: ['Relaxed wrist'] },
      })
      const { item: variation } = await call('create_variation', {
        exerciseId: exercise.id,
        name: 'At 70',
        bpm: 70,
      })
      const { item: template } = await call('create_practice_template', {
        name: `Journey template ${stamp}`,
        blocks: [
          { exerciseId: exercise.id, variationId: variation.id, durationSeconds: 60 },
          { exerciseId: exercise.id, durationSeconds: 30 },
        ],
      })
      const { item: scheduled } = await call('schedule_practice', {
        templateId: template.id,
        date: '2031-04-01',
      })

      const started = await api<{ plannedExercises: { id: string }[] }>(
        'POST',
        `/practices/${scheduled.id}/start`,
      )
      const [first, second] = started.plannedExercises
      const step = `/practices/${scheduled.id}/planned-exercises`
      await api('POST', `${step}/${first!.id}/execute`, {
        rating: 3,
        actualBpm: 68,
        criteriaMet: false,
        notes: '<p>Tense at the end</p>',
        durationSeconds: 55,
        checklistResults: [{ text: 'Relaxed wrist', met: false }],
      })
      await api('POST', `${step}/${second!.id}/skip`)
      await api('POST', `/practices/${scheduled.id}/complete`, {})

      const history = await call('list_practice_history', { pageSize: 5 })
      expect(history.practices.map((p: { practiceId: string }) => p.practiceId)).toContain(
        scheduled.id,
      )

      const results = await call('get_practice_results', { practiceId: scheduled.id })
      expect(results).toMatchObject({
        state: 'completed',
        scheduledDate: '2031-04-01',
        overallRating: null,
        notes: null,
      })
      expect(results.exercises).toMatchObject([
        {
          exerciseId: exercise.id,
          exerciseSource: 'assistant',
          variationId: variation.id,
          variationSource: 'assistant',
          state: 'performed',
          targetBpm: 70,
          achievedBpm: 68,
          plannedDurationSeconds: 60,
          actualDurationSeconds: 55,
          rating: 3,
          criteriaMet: false,
          checklist: [{ text: 'Relaxed wrist', met: false }],
          notes: 'Tense at the end',
        },
        {
          state: 'skipped',
          variationId: null,
          achievedBpm: null,
          actualDurationSeconds: null,
          rating: null,
          criteriaMet: null,
          checklist: null,
          notes: null,
        },
      ])
    } finally {
      await client.close()
    }
  })
})
