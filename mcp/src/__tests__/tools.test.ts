import { describe, it, expect, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { createServer } from '../infrastructure/entrypoints/server.js'
import { GatewayError, type GuitarPlannerGateway } from '../domain/ports/guitar-planner.gateway.js'

const exercise = (id: string, name: string, type = 'free') => ({
  id,
  name,
  type,
  difficulty: 2,
  bpm: null,
  source: 'assistant' as const,
  categories: [{ id: 'cat-1', name: 'Ritmo' }],
  payload: {},
  instructions: '<p>Despacio</p>',
})

function fakeGateway(overrides: Partial<GuitarPlannerGateway> = {}): GuitarPlannerGateway {
  return {
    listExerciseTypes: vi.fn().mockResolvedValue([{ type: 'free', creatable: true }]),
    getExerciseType: vi
      .fn()
      .mockResolvedValue({ type: 'free', creatable: true, payloadSchema: { type: 'object' } }),
    listExercises: vi
      .fn()
      .mockResolvedValue([exercise('1', 'Rasgueo pop', 'strumming'), exercise('2', 'Escala')]),
    getExercise: vi.fn().mockResolvedValue(exercise('1', 'Rasgueo pop', 'strumming')),
    listVariations: vi.fn().mockResolvedValue([{ id: 'v1', name: 'Lenta', source: 'user' }]),
    listCategories: vi.fn().mockResolvedValue([{ id: 'cat-1', name: 'Ritmo' }]),
    listStrummingPatterns: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Pop', source: 'seed' }]),
    listTemplates: vi.fn().mockResolvedValue([{ id: 't1', name: 'Base', source: 'user' }]),
    getTemplate: vi.fn().mockResolvedValue({ id: 't1', name: 'Base', source: 'user', blocks: [] }),
    ...overrides,
  }
}

async function connect(gateway: GuitarPlannerGateway) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await createServer(gateway).connect(serverSide)
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(clientSide)
  return client
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args })
  const [content] = result.content as { text: string }[]
  return { isError: result.isError === true, text: content!.text }
}

describe('MCP tools', () => {
  it('exposes exactly the eight read-only tools', async () => {
    const { tools } = await (await connect(fakeGateway())).listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'get_exercise',
      'get_exercise_type_schema',
      'get_template',
      'list_categories',
      'list_exercise_types',
      'list_strumming_patterns',
      'list_templates',
      'search_exercises',
    ])
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true)
  })

  it('search_exercises filters by name and type and returns source', async () => {
    const client = await connect(fakeGateway())
    const { text } = await call(client, 'search_exercises', { query: 'RASG', type: 'strumming' })
    expect(JSON.parse(text)).toMatchObject({
      total: 1,
      exercises: [{ id: '1', source: 'assistant' }],
    })
  })

  it('search_exercises reports the total beyond the limit', async () => {
    const { text } = await call(await connect(fakeGateway()), 'search_exercises', { limit: 1 })
    expect(JSON.parse(text)).toMatchObject({ total: 2 })
    expect(JSON.parse(text).exercises).toHaveLength(1)
  })

  it('get_exercise includes the variations', async () => {
    const client = await connect(fakeGateway())
    const { text } = await call(client, 'get_exercise', { exerciseId: '1' })
    expect(JSON.parse(text)).toMatchObject({
      instructions: '<p>Despacio</p>',
      variations: [{ id: 'v1', source: 'user' }],
    })
  })

  it.each([
    ['list_categories', {}, 'categories'],
    ['list_strumming_patterns', {}, 'strummingPatterns'],
    ['list_templates', {}, 'templates'],
    ['get_template', { templateId: 't1' }, 'blocks'],
    ['list_exercise_types', {}, 'exerciseTypes'],
    ['get_exercise_type_schema', { type: 'free' }, 'payloadSchema'],
  ])('%s returns the library data', async (name, args, key) => {
    const { isError, text } = await call(await connect(fakeGateway()), name, args)
    expect(isError).toBe(false)
    expect(JSON.parse(text)).toHaveProperty(key)
  })

  it('returns {code, message} when the gateway fails', async () => {
    const gateway = fakeGateway({
      getTemplate: vi.fn().mockRejectedValue(new GatewayError('not_found', 'Template not found')),
    })
    const { isError, text } = await call(await connect(gateway), 'get_template', {
      templateId: 'x',
    })
    expect(isError).toBe(true)
    expect(JSON.parse(text)).toEqual({ code: 'not_found', message: 'Template not found' })
  })
})
