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
    })
  })
})
