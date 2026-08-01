import { describe, it, expect } from 'vitest'
import { TriadShapesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/triad-shapes-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('TriadShapesExerciseTypePlugin', () => {
  const plugin = new TriadShapesExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.TRIAD_SHAPES)
    expect(plugin.typeId).toBe('triad_shapes')
  })

  it('returns a drill-reference default payload', () => {
    expect(plugin.defaultPayload()).toEqual({ version: 1, triadShapeDrillId: '' })
  })

  describe('validatePayload', () => {
    it('accepts a drill-reference payload (what the form sends)', () => {
      expect(() =>
        plugin.validatePayload({ version: 1, triadShapeDrillId: 'drill-123' }),
      ).not.toThrow()
    })

    it('rejects a non-object payload', () => {
      expect(() => plugin.validatePayload(null)).toThrow()
      expect(() => plugin.validatePayload('nope')).toThrow()
    })

    it('rejects a wrong version', () => {
      expect(() => plugin.validatePayload({ version: 2, triadShapeDrillId: 'x' })).toThrow()
    })

    it('rejects a missing or empty triadShapeDrillId', () => {
      expect(() => plugin.validatePayload({ version: 1 })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadShapeDrillId: '' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadShapeDrillId: '   ' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadShapeDrillId: 42 })).toThrow()
    })
  })
})
