import { describe, it, expect } from 'vitest'
import { StrummingExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/strumming-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('StrummingExerciseTypePlugin', () => {
  const plugin = new StrummingExerciseTypePlugin()

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.STRUMMING)
    expect(plugin.typeId).toBe('strumming')
  })

  it('returns a valid default payload', () => {
    expect(plugin.defaultPayload()).toEqual({
      version: 1,
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [],
      randomConstraints: null,
    })
  })

  describe('validatePayload', () => {
    const validPayload = {
      version: 1,
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 2,
      generationMode: 'fixed',
      pattern: [
        { beat: 0, stroke: 'down' },
        { beat: 2, stroke: 'up' },
      ],
      randomConstraints: null,
    }

    it('accepts a valid payload', () => {
      expect(() => plugin.validatePayload(validPayload)).not.toThrow()
    })

    it('accepts all valid time signatures', () => {
      for (const ts of ['4/4', '3/4', '2/4', '6/8']) {
        expect(() => plugin.validatePayload({ ...validPayload, timeSignature: ts })).not.toThrow()
      }
    })

    it('accepts all valid subdivisions', () => {
      for (const sub of ['eighth', 'sixteenth']) {
        expect(() => plugin.validatePayload({ ...validPayload, subdivision: sub })).not.toThrow()
      }
    })

    it('accepts all valid stroke values in pattern cells', () => {
      for (const stroke of ['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest']) {
        const p = { ...validPayload, pattern: [{ beat: 0, stroke }] }
        expect(() => plugin.validatePayload(p)).not.toThrow()
      }
    })

    it('accepts an empty pattern (no strokes active)', () => {
      expect(() => plugin.validatePayload({ ...validPayload, pattern: [] })).not.toThrow()
    })

    it('throws 422 for null payload', () => {
      expect(() => plugin.validatePayload(null)).toThrow()
      try {
        plugin.validatePayload(null)
      } catch (err) {
        expect((err as { status?: number }).status).toBe(422)
      }
    })

    it('throws 422 for invalid timeSignature', () => {
      expect(() => plugin.validatePayload({ ...validPayload, timeSignature: '5/4' })).toThrow()
    })

    it('throws 422 for invalid subdivision', () => {
      expect(() => plugin.validatePayload({ ...validPayload, subdivision: 'quarter' })).toThrow()
    })

    it('throws 422 for bars out of range', () => {
      expect(() => plugin.validatePayload({ ...validPayload, bars: 0 })).toThrow()
      expect(() => plugin.validatePayload({ ...validPayload, bars: 9 })).toThrow()
      expect(() => plugin.validatePayload({ ...validPayload, bars: 1.5 })).toThrow()
    })

    it('throws 422 for invalid generationMode', () => {
      expect(() => plugin.validatePayload({ ...validPayload, generationMode: 'unknown' })).toThrow()
    })

    it('throws 422 for invalid stroke value in pattern', () => {
      const p = { ...validPayload, pattern: [{ beat: 0, stroke: 'invalid' }] }
      expect(() => plugin.validatePayload(p)).toThrow()
    })

    it('accepts a v2 payload with a valid strummingPatternId', () => {
      expect(() =>
        plugin.validatePayload({ version: 2, strummingPatternId: 'some-uuid' }),
      ).not.toThrow()
    })

    it('throws 422 for v2 payload with missing strummingPatternId', () => {
      expect(() => plugin.validatePayload({ version: 2 })).toThrow()
      try {
        plugin.validatePayload({ version: 2 })
      } catch (err) {
        expect((err as { status?: number }).status).toBe(422)
      }
    })

    it('throws 422 for v2 payload with empty strummingPatternId', () => {
      expect(() => plugin.validatePayload({ version: 2, strummingPatternId: '' })).toThrow()
    })
  })
})
