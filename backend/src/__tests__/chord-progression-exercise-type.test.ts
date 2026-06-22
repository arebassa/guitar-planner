import { describe, it, expect } from 'vitest'
import { ChordProgressionExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/chord-progression-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'
import { resolveDegree, resolveProgression } from '../domain/services/degree-resolver.js'

describe('ChordProgressionExerciseTypePlugin', () => {
  const plugin = new ChordProgressionExerciseTypePlugin()

  it('has the correct typeId', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.CHORD_PROGRESSION)
    expect(plugin.typeId).toBe('chord_progression')
  })

  it('returns a valid default payload', () => {
    expect(plugin.defaultPayload()).toEqual({
      version: 1,
      mode: 'minor',
      degrees: [],
      strummingPatternRef: null,
      generationMode: 'fixed',
      randomConstraints: null,
    })
  })

  describe('validatePayload', () => {
    const validPayload = {
      version: 1,
      mode: 'minor',
      degrees: [
        { degree: 1, quality: 'minor' },
        { degree: 4, quality: 'minor' },
        { degree: 5, quality: 'major' },
      ],
      strummingPatternRef: 'abc123',
      generationMode: 'fixed',
      randomConstraints: null,
    }

    it('accepts a valid payload', () => {
      expect(() => plugin.validatePayload(validPayload)).not.toThrow()
    })

    it('accepts major mode', () => {
      expect(() => plugin.validatePayload({ ...validPayload, mode: 'major' })).not.toThrow()
    })

    it('accepts all valid qualities', () => {
      const qualities = [
        'major',
        'minor',
        'diminished',
        'augmented',
        'dominant7',
        'major7',
        'minor7',
      ]
      for (const quality of qualities) {
        const payload = {
          ...validPayload,
          degrees: [{ degree: 1, quality }],
        }
        expect(() => plugin.validatePayload(payload)).not.toThrow()
      }
    })

    it('accepts degrees 1 through 7', () => {
      for (let d = 1; d <= 7; d++) {
        const payload = {
          ...validPayload,
          degrees: [{ degree: d, quality: 'major' }],
        }
        expect(() => plugin.validatePayload(payload)).not.toThrow()
      }
    })

    it('rejects non-object payload', () => {
      expect(() => plugin.validatePayload(null)).toThrow()
      expect(() => plugin.validatePayload('string')).toThrow()
    })

    it('rejects invalid mode', () => {
      expect(() => plugin.validatePayload({ ...validPayload, mode: 'chromatic' })).toThrow()
    })

    it('rejects empty degrees array', () => {
      expect(() => plugin.validatePayload({ ...validPayload, degrees: [] })).toThrow()
    })

    it('rejects degree outside 1–7', () => {
      expect(() =>
        plugin.validatePayload({ ...validPayload, degrees: [{ degree: 0, quality: 'major' }] }),
      ).toThrow()
      expect(() =>
        plugin.validatePayload({ ...validPayload, degrees: [{ degree: 8, quality: 'major' }] }),
      ).toThrow()
    })

    it('rejects missing strummingPatternRef', () => {
      expect(() => plugin.validatePayload({ ...validPayload, strummingPatternRef: '' })).toThrow()
      expect(() => plugin.validatePayload({ ...validPayload, strummingPatternRef: null })).toThrow()
    })

    it('rejects invalid generationMode', () => {
      expect(() =>
        plugin.validatePayload({ ...validPayload, generationMode: 'sequential' }),
      ).toThrow()
    })
  })
})

describe('degree-resolver', () => {
  describe('resolveDegree', () => {
    it('resolves Am chord progression degrees in A minor', () => {
      expect(resolveDegree('A', 'minor', 1, 'minor')).toBe('Am')
      expect(resolveDegree('A', 'minor', 4, 'minor')).toBe('Dm')
      expect(resolveDegree('A', 'minor', 5, 'major')).toBe('E')
    })

    it('resolves C major degrees', () => {
      expect(resolveDegree('C', 'major', 1, 'major')).toBe('C')
      expect(resolveDegree('C', 'major', 4, 'major')).toBe('F')
      expect(resolveDegree('C', 'major', 5, 'major')).toBe('G')
    })

    it('resolves G major I-IV-V', () => {
      expect(resolveDegree('G', 'major', 1, 'major')).toBe('G')
      expect(resolveDegree('G', 'major', 4, 'major')).toBe('C')
      expect(resolveDegree('G', 'major', 5, 'major')).toBe('D')
    })

    it('applies quality suffixes correctly', () => {
      expect(resolveDegree('A', 'minor', 7, 'diminished')).toBe('Gdim')
      expect(resolveDegree('C', 'major', 1, 'major7')).toBe('Cmaj7')
      expect(resolveDegree('C', 'major', 2, 'minor7')).toBe('Dm7')
      expect(resolveDegree('C', 'major', 5, 'dominant7')).toBe('G7')
    })

    it('handles sharp root keys', () => {
      expect(resolveDegree('F#', 'major', 1, 'major')).toBe('F#')
      expect(resolveDegree('F#', 'major', 4, 'major')).toBe('B')
      expect(resolveDegree('F#', 'major', 5, 'major')).toBe('C#')
    })

    it('throws for unknown key', () => {
      expect(() => resolveDegree('Z', 'major', 1, 'major')).toThrow('Unknown key: Z')
    })

    it('throws for unknown mode', () => {
      expect(() => resolveDegree('A', 'chromatic', 1, 'major')).toThrow('Unknown mode: chromatic')
    })

    it('throws for degree out of range', () => {
      expect(() => resolveDegree('A', 'minor', 0, 'major')).toThrow()
      expect(() => resolveDegree('A', 'minor', 8, 'major')).toThrow()
    })
  })

  describe('resolveProgression', () => {
    it('resolves a full Am progression', () => {
      const degrees = [
        { degree: 1, quality: 'minor' },
        { degree: 4, quality: 'minor' },
        { degree: 5, quality: 'major' },
      ]
      expect(resolveProgression('A', 'minor', degrees)).toEqual(['Am', 'Dm', 'E'])
    })

    it('transposes the same progression to a different key', () => {
      const degrees = [
        { degree: 1, quality: 'minor' },
        { degree: 4, quality: 'minor' },
        { degree: 5, quality: 'major' },
      ]
      expect(resolveProgression('E', 'minor', degrees)).toEqual(['Em', 'Am', 'B'])
    })
  })
})
