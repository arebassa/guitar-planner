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

const planned = (overrides: Record<string, unknown>) => ({
  id: 'pe1',
  order: 1,
  state: 'performed',
  exerciseId: '1',
  variationId: 'v1',
  plannedDurationSeconds: 120,
  plannedDurationMode: 'timed',
  snapshotExerciseName: 'Rasgueo pop',
  snapshotExerciseType: 'strumming',
  snapshotDifficulty: 2,
  snapshotBpm: 80,
  snapshotVariationName: 'Lenta',
  snapshotMetronomePresetId: null,
  snapshotSuccessCriteria: { version: 1, type: 'checklist', items: ['Muñeca suelta'] },
  snapshotPayload: { version: 2 },
  execution: {
    rating: 4,
    actualBpm: 76,
    criteriaMet: false,
    notes: '<p>Me cuesta el <strong>cambio</strong> &amp; el ritmo</p><p><br></p>',
    durationSeconds: 95,
    checklistResults: [{ text: 'Muñeca suelta', met: false }],
    createdAt: '2027-01-04T10:02:00.000Z',
  },
  ...overrides,
})

const practice = {
  id: 'pr1',
  templateId: 't1',
  snapshotTemplateName: 'Lunes',
  state: 'partially_completed',
  scheduledDate: '2027-01-04T00:00:00.000Z',
  label: null,
  startedAt: '2027-01-04T10:00:00.000Z',
  completedAt: '2027-01-04T10:10:00.000Z',
  overallRating: null,
  notes: '<p><br></p>',
  totalDurationMinutes: 4,
  effectivePracticeDuration: 560,
  plannedExercises: [
    planned({}),
    planned({
      id: 'pe2',
      order: 2,
      state: 'skipped',
      exerciseId: 'gone',
      variationId: null,
      snapshotVariationName: null,
      snapshotBpm: null,
      plannedDurationMode: 'indefinite',
      plannedDurationSeconds: 0,
      snapshotSuccessCriteria: { version: 1, type: 'free', content: '<p></p>' },
      execution: null,
    }),
  ],
}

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
    getEffectiveConfig: vi.fn(async () => ({
      type: 'free',
      overridable: false,
      config: {},
      sources: null,
    })),
    listVariations: vi.fn().mockResolvedValue([{ id: 'v1', name: 'Lenta', source: 'user' }]),
    listCategories: vi.fn().mockResolvedValue([{ id: 'cat-1', name: 'Ritmo' }]),
    listStrummingPatterns: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Pop', source: 'seed' }]),
    listTemplates: vi.fn().mockResolvedValue([{ id: 't1', name: 'Base', source: 'user' }]),
    getTemplate: vi.fn().mockResolvedValue({ id: 't1', name: 'Base', source: 'user', blocks: [] }),
    getVariation: vi.fn().mockResolvedValue({ id: 'v1', name: 'Lenta', source: 'user' }),
    getPractice: vi.fn().mockResolvedValue(practice),
    getPracticeHistory: vi
      .fn()
      .mockResolvedValue({ items: [practice], total: 1, page: 1, pageSize: 20 }),
    listLibraryItems: vi.fn().mockResolvedValue([
      { id: 'd1', name: 'Primera posición' },
      { id: 'd2', name: 'Mástil entero' },
    ]),
    createExercise: vi.fn(async (body) => ({ ...exercise('new', body.name), ...body })),
    createVariation: vi.fn(async (_, body) => ({ id: 'v-new', ...body })),
    createStrummingPattern: vi.fn(async (body) => ({ id: 'p-new', ...body })),
    createTemplate: vi.fn(async (body) => ({ id: 't-new', ...body })),
    listAnswers: vi.fn().mockResolvedValue({ total: 0, items: [] }),
    getFretboardStats: vi.fn().mockResolvedValue({ positions: [] }),
    listFretboardPresets: vi
      .fn()
      .mockResolvedValue([{ id: 'zone-middle', kind: 'zone', name: 'Zona media' }]),
    createFretboardPreset: vi.fn(async (body) => ({ id: 'fp-new', ...body })),
    previewFretboard: vi.fn().mockResolvedValue({ total: 1 }),
    getBlockWarnings: vi.fn().mockResolvedValue([]),
    listPractices: vi.fn().mockResolvedValue([]),
    schedulePractice: vi.fn(async (slot) => ({ id: 'pr-new', ...slot })),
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
  it('exposes exactly these tools, none of which edits or deletes', async () => {
    const { tools } = await (await connect(fakeGateway())).listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'create_exercise',
      'create_fretboard_preset',
      'create_practice_template',
      'create_strumming_pattern',
      'create_variation',
      'get_effective_config',
      'get_exercise',
      'get_exercise_type_schema',
      'get_fretboard_answers',
      'get_fretboard_stats',
      'get_practice_results',
      'get_template',
      'list_categories',
      'list_exercise_types',
      'list_fretboard_presets',
      'list_library_items',
      'list_practice_history',
      'list_practices',
      'list_strumming_patterns',
      'list_templates',
      'preview_fretboard_positions',
      'schedule_practice',
      'search_exercises',
    ])
    for (const { name, annotations } of tools) {
      if (/^(create|schedule)_/.test(name)) expect(annotations?.destructiveHint).toBe(false)
      else expect(annotations?.readOnlyHint).toBe(true)
    }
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

  it('saves a preset once per kind and name, as the assistant', async () => {
    const gateway = fakeGateway()
    const client = await connect(gateway)
    const zone = { include: [{ frets: [3] }] }

    const again = await call(client, 'create_fretboard_preset', {
      kind: 'zone',
      name: 'zona media',
      zone,
    })
    const other = await call(client, 'create_fretboard_preset', {
      kind: 'practice',
      name: 'Zona media',
      settings: { noteCount: 5 },
    })

    expect(JSON.parse(again.text)).toMatchObject({ created: false, item: { id: 'zone-middle' } })
    expect(JSON.parse(other.text)).toMatchObject({ created: true })
    expect(gateway.createFretboardPreset).toHaveBeenCalledTimes(1)
    expect(gateway.createFretboardPreset).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'assistant' }),
    )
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

describe('MCP write tools', () => {
  const draft = { name: 'Nuevo', type: 'free', difficulty: 2, categoryIds: ['cat-1'] }

  it('create_exercise sends the pedagogical fields and marks the source', async () => {
    const gateway = fakeGateway()
    const input = {
      ...draft,
      instructions: '<p>Lento</p>',
      successCriteria: { version: 1, type: 'checklist', items: ['Sin tensión'] },
      physicalIntensity: 2,
      isWarmup: true,
      targetDurationMinutes: 10,
      bpmProgressionStep: 5,
      metronomePresetId: 'm1',
      url: 'https://example.com/lesson',
    }
    const { text } = await call(await connect(gateway), 'create_exercise', input)
    expect(gateway.createExercise).toHaveBeenCalledWith({ ...input, source: 'assistant' })
    expect(JSON.parse(text)).toMatchObject({ created: true, item: { id: 'new' } })
  })

  it('does not create a second exercise with the same name', async () => {
    const gateway = fakeGateway()
    const { text } = await call(await connect(gateway), 'create_exercise', {
      ...draft,
      name: '  rasgueo POP ',
    })
    expect(JSON.parse(text)).toMatchObject({ created: false, item: { id: '1' } })
    expect(gateway.createExercise).not.toHaveBeenCalled()
  })

  it('creates once when a retry overlaps the first call', async () => {
    const stored: ReturnType<typeof exercise>[] = []
    const gateway = fakeGateway({
      listExercises: vi.fn(async () => [...stored]),
      createExercise: vi.fn(async (body) => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        stored.push(exercise('new', body.name))
        return stored.at(-1)!
      }),
    })
    const client = await connect(gateway)
    await Promise.all([
      call(client, 'create_exercise', draft),
      call(client, 'create_exercise', draft),
    ])
    expect(gateway.createExercise).toHaveBeenCalledTimes(1)
  })

  it('looks for duplicate variations only within the exercise', async () => {
    const gateway = fakeGateway({
      listVariations: vi.fn(async (id) =>
        id === '1' ? [{ id: 'v1', name: 'Lenta', source: 'user' as const }] : [],
      ),
    })
    const client = await connect(gateway)
    const same = await call(client, 'create_variation', { exerciseId: '1', name: 'Lenta' })
    const other = await call(client, 'create_variation', {
      exerciseId: '2',
      name: 'Lenta',
      bpm: 60,
      strummingPatternId: 'p1',
    })
    expect(JSON.parse(same.text)).toMatchObject({ created: false })
    expect(JSON.parse(other.text)).toMatchObject({ created: true })
    expect(gateway.createVariation).toHaveBeenCalledWith('2', {
      name: 'Lenta',
      bpm: 60,
      payload: { version: 1, strummingPatternId: 'p1' },
      source: 'assistant',
    })
  })

  it('create_variation sends overrides, keeping null as "no limit"', async () => {
    const gateway = fakeGateway()
    await call(await connect(gateway), 'create_variation', {
      exerciseId: '2',
      name: 'Sin límite',
      overrides: { noteCount: null, timer: { mode: 'free' } },
    })
    expect(gateway.createVariation).toHaveBeenCalledWith('2', {
      name: 'Sin límite',
      payload: { version: 1, overrides: { noteCount: null, timer: { mode: 'free' } } },
      source: 'assistant',
    })
  })

  it('create_strumming_pattern creates a fixed pattern', async () => {
    const gateway = fakeGateway()
    await call(await connect(gateway), 'create_strumming_pattern', {
      name: 'Balada',
      timeSignature: '4/4',
      subdivision: 'eighth',
      pattern: [{ beat: 0, stroke: 'down' }],
    })
    expect(gateway.createStrummingPattern).toHaveBeenCalledWith(
      expect.objectContaining({ bars: 1, generationMode: 'fixed', source: 'assistant' }),
    )
  })

  it.each([
    ['an out-of-range difficulty', { ...draft, difficulty: 9 }],
    ['an unknown field', { ...draft, archived: true }],
    ['a blank name', { ...draft, name: '  ' }],
    ['no category', { ...draft, categoryIds: [] }],
  ])('rejects %s without calling the API', async (_, input) => {
    const gateway = fakeGateway()
    const result = await call(await connect(gateway), 'create_exercise', input)
    expect(result.isError).toBe(true)
    expect(gateway.createExercise).not.toHaveBeenCalled()
  })

  it('reports a rejection from the API as { code, message }', async () => {
    const gateway = fakeGateway({
      createExercise: vi.fn().mockRejectedValue(new GatewayError('invalid_data', 'no scale')),
    })
    const { isError, text } = await call(await connect(gateway), 'create_exercise', draft)
    expect(isError).toBe(true)
    expect(JSON.parse(text)).toEqual({ code: 'invalid_data', message: 'no scale' })
  })
})

describe('list_library_items', () => {
  it('filters by name and reports the total', async () => {
    const client = await connect(fakeGateway())
    const { text } = await call(client, 'list_library_items', {
      kind: 'fretboard_drill',
      query: 'mástil',
    })
    expect(JSON.parse(text)).toEqual({ total: 1, items: [{ id: 'd2', name: 'Mástil entero' }] })
  })

  it('asks for the chord when listing fingerings', async () => {
    const { text } = await call(await connect(fakeGateway()), 'list_library_items', {
      kind: 'chord_fingering',
    })
    expect(JSON.parse(text)).toMatchObject({ code: 'invalid_data' })
  })
})

describe('MCP templates and scheduling', () => {
  const slot = { templateId: 't1', date: '2027-01-04' }
  const oneBlock = vi
    .fn()
    .mockResolvedValue({ id: 't1', name: 'Base', source: 'user', blocks: [{ id: 'b1' }] })

  it('create_practice_template sends pinned blocks in order', async () => {
    const gateway = fakeGateway()
    await call(await connect(gateway), 'create_practice_template', {
      name: 'Lunes',
      blocks: [
        { exerciseId: 'e1', variationId: 'v1', durationSeconds: 300 },
        { exerciseId: 'e2', durationSeconds: 120 },
      ],
    })
    const pinned = { mode: 'pinned', durationMode: 'fixed', minExercises: 1, maxExercises: 1 }
    expect(gateway.createTemplate).toHaveBeenCalledWith({
      name: 'Lunes',
      source: 'assistant',
      blocks: [
        { ...pinned, exerciseId: 'e1', variationId: 'v1', durationSeconds: 300, order: 0 },
        { ...pinned, exerciseId: 'e2', durationSeconds: 120, order: 1 },
      ],
    })
  })

  it('schedules once per template and day, reporting skipped blocks', async () => {
    const warnings = [{ kind: 'pinned', blockId: 'b2', reason: 'archived' }]
    const gateway = fakeGateway({
      getTemplate: vi
        .fn()
        .mockResolvedValue({ id: 't1', name: 'B', source: 'user', blocks: [{}, {}] }),
      getBlockWarnings: vi.fn().mockResolvedValue(warnings),
    })
    const { text } = await call(await connect(gateway), 'schedule_practice', slot)
    expect(JSON.parse(text)).toMatchObject({ created: true, skippedBlocks: warnings })
    expect(gateway.schedulePractice).toHaveBeenCalledWith(slot)

    const again = fakeGateway({
      listPractices: vi.fn().mockResolvedValue([{ id: 'pr1', templateId: 't1' }]),
    })
    const retry = await call(await connect(again), 'schedule_practice', slot)
    expect(JSON.parse(retry.text)).toMatchObject({ created: false, item: { id: 'pr1' } })
    expect(again.schedulePractice).not.toHaveBeenCalled()
  })

  it('tells a short category block apart from a skipped one', async () => {
    const empty = { kind: 'category', blockId: 'b1', minExercises: 2, eligibleCount: 0 }
    const short = { kind: 'category', blockId: 'b2', minExercises: 2, eligibleCount: 1 }
    const gateway = fakeGateway({
      getTemplate: vi
        .fn()
        .mockResolvedValue({ id: 't1', name: 'B', source: 'user', blocks: [{}, {}] }),
      getBlockWarnings: vi.fn().mockResolvedValue([empty, short]),
    })
    const { text } = await call(await connect(gateway), 'schedule_practice', slot)
    expect(JSON.parse(text)).toMatchObject({
      created: true,
      skippedBlocks: [empty],
      understockedBlocks: [short],
    })
  })

  it.each([
    ['category', [{ kind: 'category', blockId: 'b1', eligibleCount: 0 }]],
    [
      'mixed',
      [
        { kind: 'pinned', blockId: 'b1' },
        { kind: 'category', blockId: 'b2', eligibleCount: 0 },
      ],
    ],
  ])('creates nothing when every %s block is empty', async (_kind, warnings) => {
    const gateway = fakeGateway({
      getTemplate: vi.fn().mockResolvedValue({
        id: 't1',
        name: 'B',
        source: 'user',
        blocks: warnings.map(() => ({})),
      }),
      getBlockWarnings: vi.fn().mockResolvedValue(warnings),
    })
    const { text } = await call(await connect(gateway), 'schedule_practice', slot)
    expect(JSON.parse(text)).toMatchObject({ code: 'invalid_data' })
    expect(gateway.schedulePractice).not.toHaveBeenCalled()
  })

  it('creates nothing when every block would be skipped', async () => {
    const gateway = fakeGateway({
      getTemplate: oneBlock,
      getBlockWarnings: vi.fn().mockResolvedValue([{ kind: 'pinned', blockId: 'b1' }]),
    })
    const { text } = await call(await connect(gateway), 'schedule_practice', slot)
    expect(JSON.parse(text)).toMatchObject({ code: 'invalid_data' })
    expect(gateway.schedulePractice).not.toHaveBeenCalled()
  })

  it('rejects a date that does not exist before touching the API', async () => {
    const gateway = fakeGateway()
    const { isError } = await call(await connect(gateway), 'schedule_practice', {
      templateId: 't1',
      date: '2027-02-30',
    })
    expect(isError).toBe(true)
    expect(gateway.schedulePractice).not.toHaveBeenCalled()
  })
})

describe('practice results', () => {
  const gateway = () =>
    fakeGateway({
      getExercise: vi.fn(async (id: string) => {
        if (id === 'gone') throw new GatewayError('not_found', 'Exercise not found')
        return exercise(id, 'Rasgueo pop', 'strumming')
      }),
    })

  it('reports what was prescribed and recorded, with null for the unknown', async () => {
    const { text } = await call(await connect(gateway()), 'get_practice_results', {
      practiceId: 'pr1',
    })
    const results = JSON.parse(text)
    expect(results).toMatchObject({
      practiceId: 'pr1',
      state: 'partially_completed',
      scheduledDate: '2027-01-04',
      overallRating: null,
      notes: null,
      plannedDurationMinutes: 4,
      effectiveSessionSeconds: 560,
    })
    expect(results.exercises[0]).toMatchObject({
      exerciseId: '1',
      exerciseSource: 'assistant',
      variationId: 'v1',
      variationSource: 'user',
      executedAt: '2027-01-04T10:02:00.000Z',
      configuration: { type: 'strumming', payload: { version: 2 } },
      plannedDurationSeconds: 120,
      actualDurationSeconds: 95,
      targetBpm: 80,
      achievedBpm: 76,
      rating: 4,
      criteriaMet: false,
      checklist: [{ text: 'Muñeca suelta', met: false }],
      notes: 'Me cuesta el cambio & el ritmo',
    })
    expect(results.exercises[1]).toMatchObject({
      state: 'skipped',
      exerciseSource: null,
      variationSource: null,
      executedAt: null,
      plannedDurationSeconds: null,
      actualDurationSeconds: null,
      targetBpm: null,
      achievedBpm: null,
      rating: null,
      successCriteria: { content: null },
      criteriaMet: null,
      checklist: null,
      notes: null,
    })
  })

  it('pages the history with the ids and dates to compare sessions', async () => {
    const api = gateway()
    const { text } = await call(await connect(api), 'list_practice_history', { page: 2 })
    expect(api.getPracticeHistory).toHaveBeenCalledWith(2, 20)
    expect(JSON.parse(text).practices[0].exercises).toEqual([
      {
        exerciseId: '1',
        exerciseName: 'Rasgueo pop',
        variationId: 'v1',
        variationName: 'Lenta',
        state: 'performed',
        executedAt: '2027-01-04T10:02:00.000Z',
      },
      {
        exerciseId: 'gone',
        exerciseName: 'Rasgueo pop',
        variationId: null,
        variationName: null,
        state: 'skipped',
        executedAt: null,
      },
    ])
  })
})
