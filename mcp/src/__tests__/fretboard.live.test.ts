import { describe, it, expect } from 'vitest'
import { connectOverStdio, callText } from './stdio-client.js'

const API = process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000'

/*
 * The fretboard learning loop as the teacher drives it (ADR-0081 to 0083). It
 * plays practices, which cannot be deleted, so it only runs against a disposable API.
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

interface Position {
  string: number
  fret: number
  note: string
}
/** A frozen Practice keeps positions only; the screen names them. */
const noteAt = ({ string, fret }: { string: number; fret: number }) =>
  ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][
    ([4, 11, 7, 2, 9, 4][string - 1]! + fret) % 12
  ]!

interface Practice {
  plannedExercises: {
    id: string
    plannedDurationSeconds: number
    snapshotPayload: {
      positions: Omit<Position, 'note'>[]
      timer: { mode: string; seconds?: number }
    }
  }[]
}

describe.skipIf(!disposable)('MCP fretboard learning loop', () => {
  it('prescribes, reads answers, reinforces the difficulties and compares', async () => {
    const stamp = Date.now()
    const client = await connectOverStdio(API)
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      JSON.parse(await callText(client, name, args))

    /** The student answers every position once: slowly and wrong on string 4, well elsewhere. */
    async function play(practiceId: string, run: string, missString: number | null) {
      const { plannedExercises } = await api<Practice>('POST', `/practices/${practiceId}/start`)
      const [planned] = plannedExercises
      const step = `/practices/${practiceId}/planned-exercises/${planned!.id}`
      await api('POST', `${step}/answers`, {
        answers: planned!.snapshotPayload.positions.map((p, i) => ({
          id: `${run}-${stamp}-${i}`,
          mode: 'recognition',
          questionNumber: i + 1,
          string: p.string,
          fret: p.fret,
          expectedNote: noteAt(p),
          answerNote: noteAt(p),
          outcome: p.string === missString ? 'wrong' : 'correct',
          responseTimeMs: p.string === missString ? 6000 : 1200,
          limitMs: null,
        })),
      })
      await api('POST', `${step}/execute`, { rating: 3, durationSeconds: 200 })
      await api('POST', `/practices/${practiceId}/complete`, {})
      return planned!
    }

    async function schedule(name: string, variationId: string, date: string) {
      const { item: template } = await call('create_practice_template', {
        name,
        blocks: [{ exerciseId, variationId, durationSeconds: 240 }],
      })
      return (await call('schedule_practice', { templateId: template.id, date })).item as {
        id: string
      }
    }

    let exerciseId = ''
    try {
      const { presets } = await call('list_fretboard_presets')
      expect(presets.length).toBeGreaterThan(20)
      const drill = await api<{ id: string }>('POST', '/library/fretboard-drills', {
        name: `Loop drill ${stamp}`,
        fretFrom: 0,
        fretTo: 12,
        strings: [1, 2, 3, 4, 5, 6],
        allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
        noteCount: null,
        timer: { mode: 'free' },
        answerMode: { mode: 'all_chromatic' },
        onWrongAnswer: 'auto_advance',
      })
      const category = await api<{ id: string }>('POST', '/categories', {
        name: `Loop ${stamp}`,
        type: 'exercise',
      })
      exerciseId = (
        await call('create_exercise', {
          name: `Loop natural notes ${stamp}`,
          type: 'fretboard_notes',
          difficulty: 2,
          categoryIds: [category.id],
          payload: {
            version: 1,
            fretboardDrillId: drill.id,
            overrides: { noteFilter: { kind: 'natural' } },
          },
        })
      ).item.id
      const overrides = {
        zone: { include: [{ strings: [3, 4], frets: [{ from: 0, to: 12 }] }] },
      }
      expect(
        await call('preview_fretboard_positions', {
          fretboardDrillId: drill.id,
          overrides: { noteFilter: { kind: 'natural' } },
          variationOverrides: overrides,
        }),
      ).toMatchObject({ total: 16 })
      const { item: variation } = await call('create_variation', {
        exerciseId,
        name: 'Strings 3 and 4',
        overrides,
      })

      const first = await schedule(`Loop first ${stamp}`, variation.id, '2031-05-01')
      const played = await play(first.id, 'first', 4)
      expect(played.plannedDurationSeconds).toBe(240)

      const { total } = await call('get_fretboard_answers', { exerciseId })
      expect(total).toBe(16)
      const stats = await call('get_fretboard_stats', { exerciseId, minSample: 1 })
      const difficult = stats.positions.filter(
        (p: { status: string }) => p.status === 'difficulty',
      ) as Position[]
      expect(difficult).toHaveLength(8)
      expect(new Set(difficult.map((p) => p.string))).toEqual(new Set([4]))

      // Reinforcement: exactly the difficult positions, at five seconds each.
      const { item: preset } = await call('create_fretboard_preset', {
        kind: 'zone',
        name: `Loop weak spots ${stamp}`,
        zone: { include: difficult.map((p) => ({ strings: [p.string], frets: [p.fret] })) },
      })
      const { item: reinforcement } = await call('create_variation', {
        exerciseId,
        name: 'Reinforcement',
        overrides: { zonePresetId: preset.id, timer: { mode: 'countdown', seconds: 5 } },
      })
      const second = await schedule(`Loop second ${stamp}`, reinforcement.id, '2031-05-02')

      // Editing the preset afterwards leaves the scheduled practice as it was.
      await api('PUT', `/fretboard/presets/${preset.id}`, {
        zone: { include: [{ strings: [1], frets: [1] }] },
      })
      const after = await play(second.id, 'second', null)
      expect(after.snapshotPayload.positions).toHaveLength(8)
      expect(after.snapshotPayload.timer).toEqual({ mode: 'countdown', seconds: 5 })

      const compared = await call('get_fretboard_stats', {
        exerciseId,
        strings: '4',
        minSample: 1,
      })
      expect(compared.total).toMatchObject({ attempts: 16, accuracy: 0.5, medianMs: 3600 })

      // A locate_all answer above fret 12 is counted without asking for that range.
      const third = await schedule(`Loop high ${stamp}`, variation.id, '2031-05-03')
      const { plannedExercises } = await api<Practice>('POST', `/practices/${third.id}/start`)
      await api(
        'POST',
        `/practices/${third.id}/planned-exercises/${plannedExercises[0]!.id}/answers`,
        {
          answers: [
            {
              id: `high-${stamp}`,
              mode: 'locate_all',
              questionNumber: 1,
              string: null,
              fret: null,
              expectedNote: 'G',
              answerNote: null,
              outcome: 'wrong',
              positions: {
                hits: [{ string: 1, fret: 15 }],
                missed: [{ string: 4, fret: 17 }],
                wrong: [{ string: 2, fret: 19 }],
              },
              responseTimeMs: 1500,
              limitMs: null,
            },
          ],
        },
      )
      await api('POST', `/practices/${third.id}/complete`, {})
      const high = await call('get_fretboard_stats', { exerciseId, mode: 'locate_all' })
      expect(high.scope).toMatchObject({ fretFrom: 0, fretTo: 19 })
      expect(high.total).toMatchObject({ attempts: 2, correct: 1 })
      expect(high.questions).toMatchObject({
        evaluated: 1,
        correct: 0,
        partial: 1,
        targets: 2,
        targetsFound: 1,
        targetsMissed: 1,
        falseSelections: 1,
      })
    } finally {
      await client.close()
    }
  })
})
