import { describe, it, expect } from 'vitest'
import { connectOverStdio, callText } from './stdio-client.js'

const API = process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000'

/*
 * The song accompaniment journey (ADR-0085), with nothing known in advance. It
 * writes content and plays a practice, so it only runs against a disposable API.
 * With PRINT_EXAMPLE=true it prints the calls and their summarised answers
 * (mcp/examples/song-accompaniment.md).
 */
const disposable = process.env['GUITAR_PLANNER_DISPOSABLE_API'] === 'true'
const print = process.env['PRINT_EXAMPLE'] === 'true'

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

type Stroke = { beat: number; stroke: string }
const down = (beat: number): Stroke => ({ beat, stroke: 'down' })

describe.skipIf(!disposable)('MCP server: a song section from discovery to results', () => {
  it('creates, checks, schedules and reads back an accompaniment', async () => {
    const stamp = Date.now()
    const client = await connectOverStdio(API)
    const call = async (
      name: string,
      args: Record<string, unknown> = {},
      summary: (answer: any) => unknown = (a) => a,
    ) => {
      const text = await callText(client, name, args)
      const answer = JSON.parse(text)
      if (print) {
        console.log(`### ${name} ${JSON.stringify(args)}\n-> ${JSON.stringify(summary(answer))}\n`)
      }
      return answer
    }
    try {
      // The one thing the test sets up: a category, as the library already has.
      await api('POST', '/categories', { name: `Songs ${stamp}`, type: 'exercise' })
      const { categories } = await call(
        'list_categories',
        {},
        (a) => `${a.categories.length} categories`,
      )
      const category = categories.find((c: { name: string }) => c.name === `Songs ${stamp}`)

      await call('get_exercise_type_schema', { type: 'chord_progression' }, (a) => ({
        alternativeExample: a.alternativeExample,
      }))

      const chords: Record<string, string> = {}
      for (const name of ['G', 'D', 'Em', 'C']) {
        const { items } = await call(
          'list_library_items',
          { kind: 'chord', query: name, limit: 1 },
          (a) => ({ items: a.items.map((c: any) => ({ id: c.id, name: c.name })) }),
        )
        expect(items[0].name).toBe(name)
        chords[name] = items[0].id
      }
      const { items: fingerings } = await call(
        'list_library_items',
        { kind: 'chord_fingering', chordId: chords['D'], limit: 1 },
        (a) => ({ items: a.items.map((f: any) => ({ id: f.id, label: f.label })) }),
      )
      await call('list_library_items', { kind: 'chord_progression' }, (a) => ({ total: a.total }))
      await call('list_strumming_patterns', {}, (a) => `${a.strummingPatterns.length} patterns`)

      const pattern = async (name: string, bars: number, cells: Stroke[]) =>
        (
          await call(
            'create_strumming_pattern',
            {
              name: `${name} ${stamp}`,
              timeSignature: '4/4',
              subdivision: 'eighth',
              bars,
              pattern: cells,
            },
            (a) => ({ created: a.created, id: a.item.id }),
          )
        ).item.id as string
      const changes = await pattern(
        'Level 1 one stroke per change',
        4,
        [0, 8, 12, 16, 24, 28].map(down),
      )
      const quarters = await pattern('Level 2 quarter downstrokes', 1, [0, 2, 4, 6].map(down))
      const eighths = await pattern(
        'Level 3 alternating eighths',
        1,
        [0, 1, 2, 3, 4, 5, 6, 7].map((beat) => ({ beat, stroke: beat % 2 ? 'up' : 'down' })),
      )

      const request = {
        name: `Song section ${stamp}`,
        type: 'chord_progression',
        difficulty: 2,
        categoryIds: [category.id],
        bpm: 60,
        payload: {
          version: 2,
          harmony: 'chords',
          chords: [
            { chordId: chords['G'], beats: 4 },
            { chordId: chords['D'], beats: 2, fingeringId: fingerings[0]?.id ?? null },
            { chordId: chords['Em'], beats: 2 },
            { chordId: chords['C'], beats: 4 },
            { chordId: chords['G'], beats: 2 },
            { chordId: chords['D'], beats: 2 },
          ],
          strummingPatternRef: changes,
        },
      }
      const summarise = (a: any) => ({ created: a.created, id: a.item?.id, ...(a.code && a) })
      const { item: exercise, created } = await call('create_exercise', request, summarise)
      expect(created).toBe(true)
      expect((await call('create_exercise', request, summarise)).created).toBe(false)
      expect((await call('create_exercise', { ...request, bpm: 90 }, summarise)).code).toBe(
        'conflict',
      )

      const variation = async (name: string, args: Record<string, unknown>) =>
        (await call('create_variation', { exerciseId: exercise.id, name, ...args }, summarise)).item
      const level2 = await variation('Level 2', { strummingPatternId: quarters })
      const level3 = await variation('Level 3', { strummingPatternId: eighths })
      const fast = await variation('Level 3 at 80', { strummingPatternId: eighths, bpm: 80 })

      await call('get_exercise', { exerciseId: exercise.id }, (a) => ({
        chords: a.payload.chords.length,
        variations: a.variations.map((v: any) => v.name),
      }))
      const effective = (variationId?: string) =>
        call(
          'get_effective_config',
          { exerciseId: exercise.id, ...(variationId && { variationId }) },
          (a) => ({
            bpm: a.progression.bpm,
            totalBeats: a.progression.totalBeats,
            cycleSeconds: a.progression.cycleSeconds,
            pattern: a.progression.strummingPattern.name,
            entries: a.progression.entries.map(
              (e: any) => `${e.name} ${e.beats}p @${e.startSeconds}s`,
            ),
          }),
        )
      const base = (await effective()).progression
      expect(base.entries.map((e: { startSeconds: number }) => e.startSeconds)).toEqual([
        0, 4, 6, 8, 12, 14,
      ])
      expect(base.cycleSeconds).toBe(16)
      expect((await effective(level2.id)).progression.strummingPattern.id).toBe(quarters)
      expect((await effective(level3.id)).progression.strummingPattern.id).toBe(eighths)
      expect((await effective(fast.id)).progression.cycleSeconds).toBe(12)

      const { item: template } = await call(
        'create_practice_template',
        {
          name: `Song template ${stamp}`,
          blocks: [{ exerciseId: exercise.id, variationId: fast.id, durationSeconds: 60 }],
        },
        summarise,
      )
      const { item: scheduled } = await call(
        'schedule_practice',
        { templateId: template.id, date: '2031-05-01' },
        summarise,
      )

      const started = await api<{ plannedExercises: any[] }>(
        'POST',
        `/practices/${scheduled.id}/start`,
      )
      const planned = started.plannedExercises[0]
      expect(planned.snapshotPayload.chords.map((c: { name: string }) => c.name)).toEqual([
        'G',
        'D',
        'Em',
        'C',
        'G',
        'D',
      ])
      expect(planned.snapshotPayload.strummingPattern.id).toBe(eighths)

      if (print) console.log(`PRACTICE_ID=${scheduled.id}`)
      // Played from the web by the E2E suite; here the app's own request.
      await api('POST', `/practices/${scheduled.id}/planned-exercises/${planned.id}/execute`, {
        rating: 4,
        actualBpm: 80,
        durationSeconds: 58,
      })
      await api('POST', `/practices/${scheduled.id}/complete`, {})

      const results = await call('get_practice_results', { practiceId: scheduled.id }, (a) => ({
        state: a.state,
        exercises: a.exercises.map((e: any) => ({
          state: e.state,
          targetBpm: e.targetBpm,
          achievedBpm: e.achievedBpm,
          rating: e.rating,
        })),
      }))
      expect(results.exercises[0]).toMatchObject({ targetBpm: 80, achievedBpm: 80, rating: 4 })
    } finally {
      await client.close()
    }
  })
})
