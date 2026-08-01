import { describe, it, expect } from 'vitest'
import { TriadChangesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/triad-changes-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('TriadChangesExerciseTypePlugin', () => {
  const plugin = new TriadChangesExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.TRIAD_CHANGES)
    expect(plugin.typeId).toBe('triad_changes')
  })

  it('returns a drill-reference default payload', () => {
    expect(plugin.defaultPayload()).toEqual({ version: 1, triadDrillId: '' })
  })

  describe('validatePayload', () => {
    it('accepts a drill-reference payload (what the form sends)', () => {
      expect(() => plugin.validatePayload({ version: 1, triadDrillId: 'drill-123' })).not.toThrow()
    })

    it('rejects a non-object payload', () => {
      expect(() => plugin.validatePayload(null)).toThrow()
      expect(() => plugin.validatePayload('nope')).toThrow()
    })

    it('rejects a wrong version', () => {
      expect(() => plugin.validatePayload({ version: 2, triadDrillId: 'x' })).toThrow()
    })

    it('rejects a missing or empty triadDrillId', () => {
      expect(() => plugin.validatePayload({ version: 1 })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadDrillId: '' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadDrillId: '   ' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, triadDrillId: 42 })).toThrow()
    })
  })
})
