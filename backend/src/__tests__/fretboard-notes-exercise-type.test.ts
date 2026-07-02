import { describe, it, expect } from 'vitest'
import { FretboardNotesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/fretboard-notes-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('FretboardNotesExerciseTypePlugin', () => {
  const plugin = new FretboardNotesExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.FRETBOARD_NOTES)
    expect(plugin.typeId).toBe('fretboard_notes')
  })

  it('returns a drill-reference default payload', () => {
    expect(plugin.defaultPayload()).toEqual({ version: 1, fretboardDrillId: '' })
  })

  describe('validatePayload', () => {
    it('accepts a drill-reference payload (what the form sends)', () => {
      expect(() =>
        plugin.validatePayload({ version: 1, fretboardDrillId: 'drill-123' }),
      ).not.toThrow()
    })

    it('rejects a non-object payload', () => {
      expect(() => plugin.validatePayload(null)).toThrow()
      expect(() => plugin.validatePayload('nope')).toThrow()
    })

    it('rejects a wrong version', () => {
      expect(() => plugin.validatePayload({ version: 2, fretboardDrillId: 'x' })).toThrow()
    })

    it('rejects a missing or empty fretboardDrillId', () => {
      expect(() => plugin.validatePayload({ version: 1 })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, fretboardDrillId: '' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, fretboardDrillId: '   ' })).toThrow()
      expect(() => plugin.validatePayload({ version: 1, fretboardDrillId: 42 })).toThrow()
    })

    // Regression for #240: the old plugin validated the full inline config and
    // rejected the drill-reference payload the form actually sends (422).
    it('no longer requires the legacy inline config fields', () => {
      expect(() =>
        plugin.validatePayload({ version: 1, fretboardDrillId: 'drill-123' }),
      ).not.toThrow()
    })
  })
})
