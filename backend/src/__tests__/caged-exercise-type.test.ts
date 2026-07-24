import { describe, it, expect } from 'vitest'
import { CagedExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/caged-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('CagedExerciseTypePlugin', () => {
  const plugin = new CagedExerciseTypePlugin()

  const validPayload = {
    version: 1,
    chordId: 'chord-123',
    selectedShapes: ['C', 'A', 'G'],
    sequenceType: 'fixed',
    customOrder: null,
    advanceMode: 'manual',
    beatsPerShape: 4,
  }

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.CAGED)
    expect(plugin.typeId).toBe('caged')
  })

  it('returns the empty-placeholder default payload', () => {
    expect(plugin.defaultPayload()).toEqual({
      version: 1,
      chordId: '',
      selectedShapes: [],
      sequenceType: 'fixed',
      customOrder: null,
      advanceMode: 'manual',
      beatsPerShape: 4,
    })
  })

  it('rejects the empty placeholder payload (no chord/shapes selected yet)', () => {
    expect(() => plugin.validatePayload(plugin.defaultPayload())).toThrow()
  })

  it('accepts a fully populated fixed-sequence payload', () => {
    expect(() => plugin.validatePayload(validPayload)).not.toThrow()
  })

  it('accepts a fully populated random-sequence payload', () => {
    expect(() => plugin.validatePayload({ ...validPayload, sequenceType: 'random' })).not.toThrow()
  })

  it('accepts a fully populated bpm advance-mode payload', () => {
    expect(() => plugin.validatePayload({ ...validPayload, advanceMode: 'bpm' })).not.toThrow()
  })

  it('rejects a non-object payload', () => {
    expect(() => plugin.validatePayload(null)).toThrow()
    expect(() => plugin.validatePayload('nope')).toThrow()
  })

  it('rejects a version other than 1', () => {
    expect(() => plugin.validatePayload({ ...validPayload, version: 2 })).toThrow(
      'version must be 1',
    )
  })

  it('rejects a missing/empty chordId', () => {
    expect(() => plugin.validatePayload({ ...validPayload, chordId: '' })).toThrow(
      'chordId must be a non-empty string',
    )
    const { chordId: _chordId, ...withoutChordId } = validPayload
    expect(() => plugin.validatePayload(withoutChordId)).toThrow(
      'chordId must be a non-empty string',
    )
  })

  it('rejects an empty selectedShapes array', () => {
    expect(() => plugin.validatePayload({ ...validPayload, selectedShapes: [] })).toThrow(
      'selectedShapes must be a non-empty array',
    )
  })

  it('rejects an invalid shape letter in selectedShapes', () => {
    expect(() => plugin.validatePayload({ ...validPayload, selectedShapes: ['C', 'X'] })).toThrow(
      'selectedShapes must be a non-empty array of CAGED shape letters',
    )
  })

  it('rejects duplicate shapes in selectedShapes', () => {
    expect(() => plugin.validatePayload({ ...validPayload, selectedShapes: ['C', 'C'] })).toThrow(
      'selectedShapes must not contain duplicates',
    )
  })

  it('rejects an invalid sequenceType', () => {
    expect(() => plugin.validatePayload({ ...validPayload, sequenceType: 'weird' })).toThrow(
      'Invalid sequenceType',
    )
  })

  it('requires customOrder when sequenceType is custom', () => {
    expect(() =>
      plugin.validatePayload({ ...validPayload, sequenceType: 'custom', customOrder: null }),
    ).toThrow('customOrder must be an array of CAGED shape letters')
  })

  it('accepts a valid customOrder matching selectedShapes as a permutation', () => {
    expect(() =>
      plugin.validatePayload({
        ...validPayload,
        sequenceType: 'custom',
        customOrder: ['G', 'C', 'A'],
      }),
    ).not.toThrow()
  })

  it('rejects a customOrder with different shapes than selectedShapes', () => {
    expect(() =>
      plugin.validatePayload({
        ...validPayload,
        sequenceType: 'custom',
        customOrder: ['C', 'A', 'E'],
      }),
    ).toThrow('customOrder must contain exactly the same shapes as selectedShapes')
  })

  it('rejects an invalid advanceMode', () => {
    expect(() => plugin.validatePayload({ ...validPayload, advanceMode: 'weird' })).toThrow(
      'Invalid advanceMode',
    )
  })

  it.each([0, -1, 1.5])('rejects an invalid beatsPerShape (%p)', (beatsPerShape) => {
    expect(() => plugin.validatePayload({ ...validPayload, beatsPerShape })).toThrow(
      'beatsPerShape must be an integer of at least 1',
    )
  })

  it('throws with status 422', () => {
    try {
      plugin.validatePayload({ ...validPayload, version: 2 })
      expect.unreachable()
    } catch (err) {
      expect((err as { status?: number }).status).toBe(422)
    }
  })
})
