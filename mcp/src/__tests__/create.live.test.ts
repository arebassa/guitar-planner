import { describe, it, expect } from 'vitest'
import { connectOverStdio, callText } from './stdio-client.js'

const API = process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000'

/* It writes content, so it only runs against a disposable API, never development. */
const disposable = process.env['GUITAR_PLANNER_DISPOSABLE_API'] === 'true'

/** The MCP server cannot delete, so the test cleans up through the API itself. */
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

describe.skipIf(!disposable)('MCP server creating content through the running API', () => {
  it('creates, prescribes and schedules, each only once', async () => {
    const stamp = Date.now()
    const category = await api<{ id: string }>('POST', '/categories', {
      name: `MCP live ${stamp}`,
      type: 'exercise',
      parentId: null,
    })
    const client = await connectOverStdio(API)
    const call = async (name: string, args: Record<string, unknown>) =>
      JSON.parse(await callText(client, name, args))
    let exerciseId: string | undefined
    let templateId: string | undefined
    let practiceId: string | undefined
    let emptyCategoryId: string | undefined
    let emptyTemplateId: string | undefined

    try {
      const draft = {
        name: `MCP live exercise ${stamp}`,
        type: 'free',
        difficulty: 2,
        categoryIds: [category.id],
        instructions: '<p>Slowly</p>',
        successCriteria: { version: 1, type: 'checklist', items: ['Relaxed wrist'] },
        physicalIntensity: 1,
        isWarmup: true,
      }
      const first = await call('create_exercise', draft)
      exerciseId = first.item.id
      expect(first).toMatchObject({ created: true, item: { source: 'assistant' } })
      expect(await call('create_exercise', draft)).toMatchObject({
        created: false,
        item: { id: exerciseId },
      })

      for (const bpm of [60, 70, 80, 90]) {
        const variation = { exerciseId, name: `At ${bpm}`, bpm }
        expect(await call('create_variation', variation)).toMatchObject({ created: true })
        expect(await call('create_variation', variation)).toMatchObject({ created: false })
      }

      const stored = await call('get_exercise', { exerciseId })
      expect(stored).toMatchObject({ isWarmup: true, physicalIntensity: 1 })
      expect(stored.variations.map((v: { bpm: number }) => v.bpm).sort()).toEqual([60, 70, 80, 90])
      expect(new Set(stored.variations.map((v: { source: string }) => v.source))).toEqual(
        new Set(['assistant']),
      )

      const [slow, , , fast] = [...stored.variations].sort(
        (a: { bpm: number }, b: { bpm: number }) => a.bpm - b.bpm,
      )
      const template = await call('create_practice_template', {
        name: `MCP live template ${stamp}`,
        blocks: [
          { exerciseId, variationId: slow.id, durationSeconds: 60 },
          { exerciseId, variationId: fast.id, durationSeconds: 90 },
        ],
      })
      templateId = template.item.id
      expect(template).toMatchObject({ created: true, item: { source: 'assistant' } })

      const slot = { templateId, date: '2031-03-10' }
      const scheduled = await call('schedule_practice', slot)
      practiceId = scheduled.item.id
      expect(scheduled).toMatchObject({ created: true, skippedBlocks: [] })
      expect(await call('schedule_practice', slot)).toMatchObject({ created: false })

      // Frozen: changing the variation afterwards does not reach the Practice.
      await api('PATCH', `/exercises/${exerciseId}/variations/${slow.id}`, { bpm: 200 })
      const { practices } = await call('list_practices', { date: slot.date })
      const mine = practices.filter((p: { id: string }) => p.id === practiceId)
      expect(mine).toHaveLength(1)
      expect(
        mine[0].plannedExercises.map(
          (e: { variationId: string; snapshotBpm: number; plannedDurationSeconds: number }) => [
            e.variationId,
            e.snapshotBpm,
            e.plannedDurationSeconds,
          ],
        ),
      ).toEqual([
        [slow.id, 60, 60],
        [fast.id, 90, 90],
      ])

      // A template the UI could have made: an empty category block and a pinned
      // block whose exercise is blocked. Nothing of it could be played.
      emptyCategoryId = (
        await api<{ id: string }>('POST', '/categories', {
          name: `MCP live empty ${stamp}`,
          type: 'exercise',
        })
      ).id
      await api('PATCH', `/exercises/${exerciseId}`, {
        temporaryBlockUntil: '2999-01-01T00:00:00.000Z',
      })
      const block = { durationMode: 'fixed', durationSeconds: 60, minExercises: 1, maxExercises: 1 }
      emptyTemplateId = (
        await api<{ id: string }>('POST', '/templates', {
          name: `MCP live unplayable ${stamp}`,
          blocks: [
            { ...block, mode: 'category', categoryId: emptyCategoryId, order: 0 },
            { ...block, mode: 'pinned', exerciseId, order: 1 },
          ],
        })
      ).id
      expect(
        await call('schedule_practice', { templateId: emptyTemplateId, date: '2031-03-11' }),
      ).toMatchObject({ code: 'invalid_data' })
      expect((await call('list_practices', { date: '2031-03-11' })).practices).toEqual(
        expect.not.arrayContaining([expect.objectContaining({ templateId: emptyTemplateId })]),
      )
    } finally {
      await client.close()
      if (practiceId) await api('DELETE', `/practices/${practiceId}`)
      if (templateId) await api('DELETE', `/templates/${templateId}`)
      if (emptyTemplateId) await api('DELETE', `/templates/${emptyTemplateId}`)
      if (exerciseId) await api('DELETE', `/exercises/${exerciseId}`)
      if (emptyCategoryId) await api('POST', `/categories/${emptyCategoryId}/archive`)
      await api('POST', `/categories/${category.id}/archive`)
    }
  })

  it('overrides a library drill for one variation, before and after scheduling', async () => {
    const stamp = Date.now()
    const drill = await api<{ id: string }>('POST', '/library/fretboard-drills', {
      name: `MCP live drill ${stamp}`,
      fretFrom: 0,
      fretTo: 12,
      strings: [1, 2, 3],
      allowedNotes: ['C', 'D'],
      noteCount: 30,
      timer: { mode: 'countdown', seconds: 90 },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'manual_advance',
    })
    const category = await api<{ id: string }>('POST', '/categories', {
      name: `MCP live overrides ${stamp}`,
      type: 'exercise',
    })
    const client = await connectOverStdio(API)
    const call = async (name: string, args: Record<string, unknown>) =>
      JSON.parse(await callText(client, name, args))
    let exerciseId: string | undefined
    let templateId: string | undefined
    let practiceId: string | undefined

    try {
      const schema = await call('get_exercise_type_schema', { type: 'fretboard_notes' })
      expect(Object.keys(schema.variationPayloadSchema.properties.overrides.properties)).toContain(
        'noteCount',
      )

      const { presets } = await call('list_fretboard_presets', { kind: 'zone' })
      expect(presets.map((p: { id: string }) => p.id)).toContain('zone-central')
      const zone = { include: [{ strings: [3, 4], frets: [{ from: 0, to: 12 }] }] }
      const custom = await call('create_fretboard_preset', {
        kind: 'zone',
        name: `MCP live zone ${stamp}`,
        zone,
      })
      expect(custom).toMatchObject({ created: true, item: { source: 'assistant', zone } })
      expect(
        await call('preview_fretboard_positions', {
          overrides: { zonePresetId: custom.item.id, noteFilter: { kind: 'natural' } },
        }),
      ).toMatchObject({ total: 16, config: { strings: [3, 4] } })

      exerciseId = (
        await call('create_exercise', {
          name: `MCP live fretboard ${stamp}`,
          type: 'fretboard_notes',
          difficulty: 2,
          categoryIds: [category.id],
          payload: { version: 1, fretboardDrillId: drill.id, overrides: { fretTo: 5 } },
        })
      ).item.id
      const variationId = (
        await call('create_variation', {
          exerciseId,
          name: 'Open',
          overrides: { noteCount: null, timer: { mode: 'free' } },
        })
      ).item.id

      expect(await call('get_effective_config', { exerciseId, variationId })).toMatchObject({
        config: { fretTo: 5, noteCount: null, timer: { mode: 'free' }, fretFrom: 0 },
        sources: { fretTo: 'exercise', noteCount: 'variation', fretFrom: 'library' },
      })

      // Zones and presets (ADR-0081) travel through the same tools.
      const zoned = (
        await call('create_variation', {
          exerciseId,
          name: 'Central strings',
          overrides: {
            zone: { include: [{ strings: [3, 4], frets: [{ from: 0, to: 12 }] }] },
            noteFilter: { kind: 'natural' },
            practicePresetId: 'practice-fluency',
          },
        })
      ).item.id
      const { config } = await call('get_effective_config', { exerciseId, variationId: zoned })
      expect(config).toMatchObject({
        strings: [3, 4],
        timer: { mode: 'countdown', seconds: 5 },
        noteCount: null,
        endCondition: 'time',
      })
      expect(config.positions).toContainEqual({ string: 4, fret: 0 })
      expect(config.positions).not.toContainEqual({ string: 1, fret: 0 })

      templateId = (
        await call('create_practice_template', {
          name: `MCP live overrides ${stamp}`,
          blocks: [{ exerciseId, variationId, durationSeconds: 240 }],
        })
      ).item.id
      const date = '2031-04-10'
      practiceId = (await call('schedule_practice', { templateId, date })).item.id

      // Later library edits do not reach the scheduled practice.
      await api('PATCH', `/library/fretboard-drills/${drill.id}`, { fretTo: 20 })
      const { practices } = await call('list_practices', { date })
      const mine = practices.find((p: { id: string }) => p.id === practiceId)
      expect(mine.plannedExercises[0].snapshotPayload).toMatchObject({
        fretTo: 5,
        noteCount: null,
        timer: { mode: 'free' },
      })
    } finally {
      await client.close()
      if (practiceId) await api('DELETE', `/practices/${practiceId}`)
      if (templateId) await api('DELETE', `/templates/${templateId}`)
      if (exerciseId) await api('DELETE', `/exercises/${exerciseId}`)
      await api('DELETE', `/library/fretboard-drills/${drill.id}`)
      await api('POST', `/categories/${category.id}/archive`)
    }
  })
})
