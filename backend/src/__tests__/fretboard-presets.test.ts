import { describe, it, expect } from 'vitest'
import {
  CreateFretboardPreset,
  ListFretboardPresets,
  UpdateFretboardPreset,
} from '../application/usecases/FretboardPresets.js'
import { FRETBOARD_PRESETS } from '../domain/model/fretboard-presets.js'
import type {
  CustomPreset,
  FretboardPresetRepository,
} from '../domain/ports/fretboard-preset.repository.js'
import { resolveFretboardConfig, WHOLE_NECK } from '../domain/services/fretboard-config.service.js'

function memoryRepo(): FretboardPresetRepository {
  const rows: CustomPreset[] = []
  return {
    findAll: async () => [...rows],
    findById: async (id) => rows.find((r) => r.id === id) ?? null,
    create: async (data) => {
      const row = { ...data, id: `custom-${rows.length + 1}` }
      rows.push(row)
      return row
    },
    update: async (id, changes) =>
      Object.assign(rows.find((r) => r.id === id)!, JSON.parse(JSON.stringify(changes))),
  }
}

const zone = { include: [{ strings: [4], frets: [7] }] }

describe('custom fretboard presets', () => {
  it('are listed after the factory ones and usable by id', async () => {
    const repo = memoryRepo()
    const zonePreset = await new CreateFretboardPreset(repo).execute({
      kind: 'zone',
      name: 'Weak spots',
      zone,
      source: 'assistant',
    })
    const pace = await new CreateFretboardPreset(repo).execute({
      kind: 'practice',
      name: 'Seven seconds',
      settings: { timer: { mode: 'countdown', seconds: 7 } },
    })

    const listed = await new ListFretboardPresets(repo).execute()
    const { config } = await resolveFretboardConfig(
      WHOLE_NECK,
      { overrides: { zonePresetId: zonePreset.id, practicePresetId: pace.id } },
      undefined,
      { presets: repo },
    )

    expect(listed).toHaveLength(FRETBOARD_PRESETS.length + 2)
    expect(zonePreset).toMatchObject({ factory: false, source: 'assistant', zone })
    expect(config).toMatchObject({
      positions: [{ string: 4, fret: 7 }],
      timer: { mode: 'countdown', seconds: 7 },
    })
  })

  it.each([
    [{ kind: 'zone', name: 'zona media', zone }, 409],
    [{ kind: 'zone', name: ' ', zone }, 422],
    [
      {
        kind: 'zone',
        name: 'Empty',
        zone: { include: [{ frets: [3] }], exclude: [{ frets: [3] }] },
      },
      422,
    ],
    [{ kind: 'practice', name: 'None', settings: {} }, 422],
    [{ kind: 'practice', name: 'Zone inside', settings: { zone } }, 422],
    [
      { kind: 'practice', name: 'No limit', settings: { endCondition: 'count', noteCount: null } },
      422,
    ],
    [{ kind: 'other', name: 'Kind' }, 422],
  ])('refuses %j', async (input, status) => {
    await expect(
      new CreateFretboardPreset(memoryRepo()).execute(input as never),
    ).rejects.toMatchObject({ status })
  })

  it('can be edited unlike factory ones, and reject the wrong kind of reference', async () => {
    const repo = memoryRepo()
    const preset = await new CreateFretboardPreset(repo).execute({ kind: 'zone', name: 'A', zone })
    const update = new UpdateFretboardPreset(repo)

    await expect(update.execute('zone-full', { name: 'B' })).rejects.toMatchObject({ status: 422 })
    await expect(update.execute(preset.id, { name: 'B' })).resolves.toMatchObject({ name: 'B' })
    await expect(
      resolveFretboardConfig(
        WHOLE_NECK,
        { overrides: { practicePresetId: preset.id } },
        undefined,
        { presets: repo },
      ),
    ).rejects.toMatchObject({ status: 422 })
  })
})
