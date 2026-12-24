import { describe, it, expect } from 'vitest'
import { LIBRARY_KINDS } from '../domain/ports/guitar-planner.gateway.js'
import { connectOverStdio, callText } from './stdio-client.js'

/** `npm run test:live`: needs the backend running. Fails, rather than skips, without it. */
describe('MCP server against the running API', () => {
  it('reads the library and reports source', async () => {
    const client = await connectOverStdio(
      process.env['GUITAR_PLANNER_API_URL'] ?? 'http://backend:3000',
    )

    const found = JSON.parse(await callText(client, 'search_exercises', { limit: 1 }))
    expect(found.total).toBeGreaterThan(0)
    expect(found.exercises[0].source).toMatch(/seed|user|assistant/)
    const detail = JSON.parse(
      await callText(client, 'get_exercise', { exerciseId: found.exercises[0].id }),
    )
    expect(detail).toHaveProperty('variations')

    for (const name of ['list_categories', 'list_strumming_patterns', 'list_templates']) {
      expect(await callText(client, name)).not.toContain('"code"')
    }
    const { templates } = JSON.parse(await callText(client, 'list_templates'))
    expect(templates[0].source).toBeDefined()
    expect(await callText(client, 'get_template', { templateId: templates[0].id })).toContain(
      '"blocks"',
    )
    const { exerciseTypes } = JSON.parse(await callText(client, 'list_exercise_types'))
    for (const { type } of exerciseTypes) {
      expect(await callText(client, 'get_exercise_type_schema', { type })).toContain(
        '"payloadSchema"',
      )
    }
    for (const kind of LIBRARY_KINDS.filter((k) => k !== 'chord_fingering')) {
      const listed = await callText(client, 'list_library_items', { kind, limit: 1 })
      expect(listed).toContain('"total"')
    }
    const chords = JSON.parse(
      await callText(client, 'list_library_items', { kind: 'chord', limit: 1 }),
    )
    expect(
      await callText(client, 'list_library_items', {
        kind: 'chord_fingering',
        chordId: chords.items[0].id,
      }),
    ).toContain('"total"')

    // Invalid input only: a live test must not leave content behind.
    const rejected = await callText(client, 'create_exercise', {
      name: `live ${Date.now()}`,
      type: 'scales',
      difficulty: 1,
      categoryIds: ['missing'],
    })
    expect(JSON.parse(rejected)).toMatchObject({ code: 'invalid_data' })
    await client.close()
  })
})
