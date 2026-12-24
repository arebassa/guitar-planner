import { describe, it, expect } from 'vitest'
import { connectOverStdio, callText } from './stdio-client.js'

const API = process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000'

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

describe('MCP server creating content through the running API', () => {
  it('creates an exercise with four variations, once', async () => {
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
    } finally {
      await client.close()
      if (exerciseId) await api('DELETE', `/exercises/${exerciseId}`)
      await api('POST', `/categories/${category.id}/archive`)
    }
  })
})
