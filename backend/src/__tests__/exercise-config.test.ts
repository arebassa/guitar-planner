import { describe, it, expect } from 'vitest'
import { FRETBOARD_NOTES_CONFIG } from '../domain/model/fretboard-notes-config.js'
import { overridesOf, resolveConfig } from '../domain/model/overridable-config.js'
import { buildSnapshotPayload } from '../domain/services/planned-exercise-snapshot.service.js'
import { ExerciseConfigService } from '../domain/services/exercise-config.service.js'
import type { FretboardDrillRepository } from '../domain/ports/fretboard-drill.repository.js'

const DRILL = {
  id: 'drill-1',
  name: 'Drill',
  fretFrom: 0,
  fretTo: 12,
  strings: [1, 2],
  allowedNotes: ['C'],
  noteCount: 30,
  timer: { mode: 'countdown', seconds: 90 },
  answerMode: { mode: 'pool_only' },
  onWrongAnswer: 'manual_advance',
}
const repo = { findById: async () => ({ ...DRILL }) } as unknown as FretboardDrillRepository
const exercisePayload = (overrides?: Record<string, unknown>) => ({
  version: 1,
  fretboardDrillId: 'drill-1',
  ...(overrides && { overrides }),
})

describe('fretboard_notes overrides', () => {
  it('inherits, disables a limit and sets a value, variation over exercise over library', () => {
    const { config, sources } = resolveConfig(
      FRETBOARD_NOTES_CONFIG,
      DRILL,
      exercisePayload({ noteCount: null, fretTo: 5 }),
      { version: 1, overrides: { fretTo: 7, timer: { mode: 'free' } } },
    )

    expect(config).toMatchObject({ noteCount: null, fretTo: 7, timer: { mode: 'free' } })
    expect(config['strings']).toEqual([1, 2])
    expect(sources).toMatchObject({
      noteCount: 'exercise',
      fretTo: 'variation',
      strings: 'library',
    })
  })

  it.each([
    [{ noteCount: 0 }],
    [{ timer: { mode: 'countdown' } }],
    [{ timer: { mode: 'countdown', seconds: 0 } }],
    [{ timer: { mode: 'free', seconds: 3 } }],
    [{ strings: [] }],
    [{ fretTo: null }],
    [{ name: 'other' }],
    [{ toString: 1 }],
  ])('refuses %j', (overrides) => {
    expect(() => overridesOf(FRETBOARD_NOTES_CONFIG, { overrides })).toThrow()
  })

  it('refuses values that only clash once resolved', async () => {
    const service = new ExerciseConfigService(repo)

    await expect(
      service.validate('fretboard_notes', exercisePayload(), {
        version: 1,
        overrides: { fretFrom: 12 },
      }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('refuses a variation override on a type that takes none', async () => {
    const service = new ExerciseConfigService(repo)

    await expect(
      service.validate('free', { version: 1 }, { version: 1, overrides: {} }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it.each([
    [{ endCondition: 'count', noteCount: null }],
    [{ endCondition: 'first', noteCount: null }],
    [{ endCondition: 'free', onTimeUp: 'stop' }],
    [{ onTimeUp: 'stop' }],
  ])('refuses the end condition %j', async (overrides) => {
    const service = new ExerciseConfigService(repo)

    await expect(
      service.validate('fretboard_notes', exercisePayload(overrides)),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('drops an inherited onTimeUp once a variation stops using time', () => {
    const { config } = resolveConfig(
      FRETBOARD_NOTES_CONFIG,
      DRILL,
      exercisePayload({ endCondition: 'time', onTimeUp: 'continue' }),
      { version: 1, overrides: { endCondition: 'free' } },
    )

    expect(config['endCondition']).toBe('free')
    expect(config).not.toHaveProperty('onTimeUp')
  })

  it('freezes the resolved values in the snapshot', async () => {
    const snapshot = await buildSnapshotPayload(
      'fretboard_notes',
      exercisePayload({ noteCount: null }),
      { fretboardDrillRepo: repo },
      { version: 1, overrides: { timer: { mode: 'free' } } },
    )

    expect(snapshot).toEqual({
      version: 1,
      fretFrom: 0,
      fretTo: 12,
      strings: [1, 2],
      allowedNotes: ['C'],
      noteCount: null,
      timer: { mode: 'free' },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'manual_advance',
      positions: [
        { string: 1, fret: 8 },
        { string: 2, fret: 1 },
      ],
    })
  })
})

describe.each([
  {
    type: 'fretboard_sweep',
    idField: 'sweepDrillId',
    item: { ...DRILL, timer: { mode: 'free' } },
    overrides: { timer: { mode: 'countdown', seconds: 5 } },
    refused: { timer: { mode: 'metronome' } },
  },
  {
    type: 'triad_shapes',
    idField: 'triadShapeDrillId',
    item: {
      name: 'Shapes',
      roots: ['C'],
      qualities: ['major'],
      stringSets: ['4-3-2'],
      inversions: ['root'],
      fretFrom: 0,
      fretTo: 12,
      sequenceLength: 8,
      timer: { mode: 'metronome' },
      beatsPerShape: 4,
    },
    overrides: { beatsPerShape: 2, sequenceLength: 4 },
    refused: { sequenceLength: 1 },
  },
])('$type overrides', ({ type, idField, item, overrides, refused }) => {
  const library = { ...item }
  const items = { findById: async () => ({ ...library }) } as never
  const service = new ExerciseConfigService(repo, { sweep: items, triadShapes: items })
  const payload = { version: 1, [idField]: 'item-1' }

  it('freezes the name and resolved settings, unaffected by later library edits', async () => {
    const snapshot = await buildSnapshotPayload(
      type,
      { ...payload, overrides },
      { configs: service },
    )
    library.fretTo = 3

    expect(snapshot).toMatchObject({
      [idField]: 'item-1',
      config: { name: item.name, fretTo: 12, ...overrides },
    })
    expect(snapshot).not.toHaveProperty('overrides')
  })

  it('refuses a value the library item would refuse', async () => {
    await expect(
      service.validate(type, payload, { version: 1, overrides: refused }),
    ).rejects.toMatchObject({ status: 422 })
  })
})

describe('types that keep their settings in the Exercise', () => {
  const service = new ExerciseConfigService(repo)
  const freeze = (type: string, payload: Record<string, unknown>, variation?: object) =>
    buildSnapshotPayload(type, payload, { configs: service }, variation as never)

  it('keeps the previous timing when nothing is stated', async () => {
    expect(
      await freeze('chord_changes', { version: 1, randomConstraints: { sequenceLength: 6 } }),
    ).toMatchObject({ config: { beatsPerChord: 4, sequenceLength: 6 } })
  })

  it('applies a variation over the exercise', async () => {
    expect(
      await freeze(
        'chord_progression',
        { version: 1, overrides: { beatsPerChord: 8 } },
        { version: 1, overrides: { beatsPerChord: 2 } },
      ),
    ).toMatchObject({ config: { beatsPerChord: 2 } })
    expect(
      await freeze(
        'caged',
        { version: 1, advanceMode: 'manual', beatsPerShape: 4 },
        { version: 1, overrides: { beatsPerShape: 2 } },
      ),
    ).toMatchObject({ config: { advanceMode: 'manual', beatsPerShape: 2 } })
  })

  it.each([
    ['caged', { version: 1, overrides: { beatsPerShape: 2 } }, undefined],
    ['chord_changes', { version: 1, overrides: { beatsPerChord: 0 } }, undefined],
    ['sight_reading', { version: 1, barCount: 4 }, { version: 1, overrides: { barCount: 0 } }],
  ])('refuses %s settings that do not belong or make sense', async (type, payload, variation) => {
    await expect(service.validate(type, payload, variation)).rejects.toMatchObject({ status: 422 })
  })

  it('freezes a whole drill, not just what can be overridden', async () => {
    const drills = { findById: async () => ({ name: 'Walk', steps: [{ finger: 1 }] }) } as never
    const snapshot = await buildSnapshotPayload(
      'spiderwalk',
      { version: 1, spiderwalkDrillId: 's' },
      { configs: new ExerciseConfigService(repo, { spiderwalk: drills }) },
    )

    expect(snapshot).toMatchObject({ config: { name: 'Walk', steps: [{ finger: 1 }] } })
  })
})
