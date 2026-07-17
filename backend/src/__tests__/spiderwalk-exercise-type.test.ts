import { describe, it, expect } from 'vitest'
import { SpiderwalkExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/spiderwalk-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'
import { validateName, validateSteps } from '../domain/model/spiderwalk-drill.entity.js'

describe('SpiderwalkExerciseTypePlugin', () => {
  const plugin = new SpiderwalkExerciseTypePlugin()

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.SPIDERWALK)
    expect(plugin.typeId).toBe('spiderwalk')
  })

  it('returns the empty-placeholder default payload', () => {
    expect(plugin.defaultPayload()).toEqual({ version: 1, spiderwalkDrillId: '' })
  })

  it('rejects the empty placeholder payload (no drill selected yet)', () => {
    expect(() => plugin.validatePayload(plugin.defaultPayload())).toThrow(
      'spiderwalkDrillId must be a non-empty string',
    )
  })

  it('accepts a fully populated payload', () => {
    expect(() =>
      plugin.validatePayload({ version: 1, spiderwalkDrillId: 'drill-123' }),
    ).not.toThrow()
  })

  it('rejects a non-object payload', () => {
    expect(() => plugin.validatePayload(null)).toThrow()
    expect(() => plugin.validatePayload('nope')).toThrow()
  })

  it('rejects a version other than 1', () => {
    expect(() => plugin.validatePayload({ version: 2, spiderwalkDrillId: 'x' })).toThrow(
      'version must be 1',
    )
  })

  it('rejects a missing spiderwalkDrillId', () => {
    expect(() => plugin.validatePayload({ version: 1 })).toThrow(
      'spiderwalkDrillId must be a non-empty string',
    )
  })

  it('throws with status 422', () => {
    try {
      plugin.validatePayload({ version: 2 })
      expect.unreachable()
    } catch (err) {
      expect((err as { status?: number }).status).toBe(422)
    }
  })
})

describe('SpiderwalkDrill validation', () => {
  const baseStep = { finger: 1, fret: 1, string: 6, technique: 'free_picking' as const }

  it('accepts a valid name/steps', () => {
    expect(() => validateName('Chromatic 1-4')).not.toThrow()
    expect(() => validateSteps([baseStep])).not.toThrow()
  })

  it('accepts fret 0 (open string)', () => {
    expect(() => validateSteps([{ ...baseStep, fret: 0 }])).not.toThrow()
  })

  it('rejects an empty name', () => {
    expect(() => validateName('')).toThrow('Name is required')
    expect(() => validateName('   ')).toThrow('Name is required')
  })

  it('rejects an empty steps array', () => {
    expect(() => validateSteps([])).toThrow('steps must be a non-empty array')
  })

  it.each([
    [{ ...baseStep, finger: 0 }, 'finger'],
    [{ ...baseStep, finger: 5 }, 'finger'],
    [{ ...baseStep, fret: -1 }, 'fret'],
    [{ ...baseStep, fret: 23 }, 'fret'],
    [{ ...baseStep, string: 0 }, 'string'],
    [{ ...baseStep, string: 7 }, 'string'],
  ])('rejects an out-of-range step field (%o)', (step, field) => {
    expect(() => validateSteps([step])).toThrow(new RegExp(field))
  })

  it('accepts a step with each explicit technique', () => {
    expect(() => validateSteps([{ ...baseStep, technique: 'hammer_on' }])).not.toThrow()
    expect(() => validateSteps([{ ...baseStep, technique: 'pull_off' }])).not.toThrow()
    expect(() => validateSteps([{ ...baseStep, technique: 'alternate_picking' }])).not.toThrow()
  })

  it('rejects a step with an invalid technique', () => {
    expect(() => validateSteps([{ ...baseStep, technique: 'bad_technique' as never }])).toThrow(
      'technique must be one of',
    )
  })

  it('rejects a step with a null technique', () => {
    expect(() => validateSteps([{ ...baseStep, technique: null as never }])).toThrow(
      'technique must be one of',
    )
  })
})
