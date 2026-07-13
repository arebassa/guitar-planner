import { describe, it, expect } from 'vitest'
import { GuitarProExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/guitar-pro-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('GuitarProExerciseTypePlugin', () => {
  const plugin = new GuitarProExerciseTypePlugin()

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.GUITAR_PRO)
    expect(plugin.typeId).toBe('guitar_pro')
  })

  it('returns the empty-placeholder default payload', () => {
    expect(plugin.defaultPayload()).toEqual({
      version: 1,
      filePath: '',
      originalFilename: '',
      trackIndex: 0,
      artist: null,
    })
  })

  it('accepts the empty placeholder payload used at creation time', () => {
    expect(() => plugin.validatePayload(plugin.defaultPayload())).not.toThrow()
  })

  it('accepts a fully populated payload', () => {
    expect(() =>
      plugin.validatePayload({
        version: 1,
        filePath: '/uploads/exercises/abc/song.gp5',
        originalFilename: 'song.gp5',
        trackIndex: 2,
        artist: 'Nightwish',
      }),
    ).not.toThrow()
  })

  it('accepts a null artist', () => {
    expect(() =>
      plugin.validatePayload({
        version: 1,
        filePath: '',
        originalFilename: '',
        trackIndex: 0,
        artist: null,
      }),
    ).not.toThrow()
  })

  it('rejects a non-object payload', () => {
    expect(() => plugin.validatePayload(null)).toThrow()
    expect(() => plugin.validatePayload('nope')).toThrow()
  })

  it('rejects a version other than 1', () => {
    expect(() => plugin.validatePayload({ version: 2 })).toThrow('version must be 1')
  })

  it('rejects a non-string filePath', () => {
    expect(() => plugin.validatePayload({ version: 1, filePath: 42 })).toThrow(
      'filePath must be a string',
    )
  })

  it('rejects a non-number trackIndex', () => {
    expect(() => plugin.validatePayload({ version: 1, trackIndex: '0' })).toThrow(
      'trackIndex must be a number',
    )
  })

  it('rejects a non-string, non-null artist', () => {
    expect(() => plugin.validatePayload({ version: 1, artist: 42 })).toThrow(
      'artist must be a string or null',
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
