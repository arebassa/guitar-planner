import { describe, it, expect } from 'vitest'
import { LooperExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/looper-exercise-type.plugin.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'

describe('LooperExerciseTypePlugin', () => {
  const plugin = new LooperExerciseTypePlugin()
  const validSegment = { label: 'Estribillo', start: 0, end: 10, repeatCount: 3, playbackRate: 1 }

  it('has the correct typeId constant', () => {
    expect(plugin.typeId).toBe(EXERCISE_TYPE.LOOPER)
    expect(plugin.typeId).toBe('looper')
  })

  it('returns a default payload that passes its own validation', () => {
    const defaultPayload = plugin.defaultPayload()
    expect(defaultPayload).toEqual({
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    })
    expect(() => plugin.validatePayload(defaultPayload)).not.toThrow()
  })

  it('rejects a non-object payload', () => {
    expect(() => plugin.validatePayload(null)).toThrow()
    expect(() => plugin.validatePayload('nope')).toThrow()
  })

  it('rejects a version other than 1', () => {
    expect(() =>
      plugin.validatePayload({
        version: 2,
        mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
        segments: [validSegment],
      }),
    ).toThrow('version must be 1')
  })

  it('throws with status 422', () => {
    try {
      plugin.validatePayload({ version: 2 })
      expect.unreachable()
    } catch (err) {
      expect((err as { status?: number }).status).toBe(422)
    }
  })

  describe('mediaSource', () => {
    it('rejects a missing/invalid origin', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'dropbox', mediaKind: 'video' },
          segments: [validSegment],
        }),
      ).toThrow('mediaSource.origin must be one of')
    })

    it('rejects an invalid mediaKind', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'text', filePath: '' },
          segments: [validSegment],
        }),
      ).toThrow('mediaSource.mediaKind must be one of')
    })

    it('rejects a youtube origin with mediaKind "audio"', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'youtube', mediaKind: 'audio', url: 'https://youtu.be/abc' },
          segments: [validSegment],
        }),
      ).toThrow('mediaKind must be "video" when origin is "youtube"')
    })

    it('accepts an "uploaded" origin with an empty filePath (staged, not yet uploaded)', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath: '' },
          segments: [validSegment],
        }),
      ).not.toThrow()
    })

    it('rejects an "external_url" origin with an empty url', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'external_url', mediaKind: 'audio', url: '' },
          segments: [validSegment],
        }),
      ).toThrow('mediaSource.url is required')
    })

    it('accepts a fully populated "external_url" origin', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: {
            origin: 'external_url',
            mediaKind: 'video',
            url: 'https://mi-servidor.local/riff.mp4',
          },
          segments: [validSegment],
        }),
      ).not.toThrow()
    })

    it('rejects a "youtube" origin with a missing url', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'youtube', mediaKind: 'video' },
          segments: [validSegment],
        }),
      ).toThrow('mediaSource.url is required')
    })
  })

  describe('segments', () => {
    it('rejects an empty segments array', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [],
        }),
      ).toThrow('segments must be a non-empty array')
    })

    it('rejects a segment where end <= start', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, start: 10, end: 10 }],
        }),
      ).toThrow('segment.end must be a number greater than segment.start')
    })

    it('rejects a negative start', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, start: -1 }],
        }),
      ).toThrow('segment.start must be a number ≥ 0')
    })

    it('accepts start === 0', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, start: 0, end: 1 }],
        }),
      ).not.toThrow()
    })

    it('accepts repeatCount "infinite"', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, repeatCount: 'infinite' }],
        }),
      ).not.toThrow()
    })

    it('rejects a repeatCount of 0', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, repeatCount: 0 }],
        }),
      ).toThrow('segment.repeatCount must be a positive integer or "infinite"')
    })

    it('rejects a non-integer repeatCount', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, repeatCount: 2.5 }],
        }),
      ).toThrow('segment.repeatCount must be a positive integer or "infinite"')
    })

    it('rejects a playbackRate outside 0.25–2', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, playbackRate: 3 }],
        }),
      ).toThrow('segment.playbackRate must be a number between 0.25 and 2')
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ ...validSegment, playbackRate: 0.1 }],
        }),
      ).toThrow('segment.playbackRate must be a number between 0.25 and 2')
    })

    it('accepts a null or omitted label', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ start: 0, end: 10, repeatCount: 1, playbackRate: 1, label: null }],
        }),
      ).not.toThrow()
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [{ start: 0, end: 10, repeatCount: 1, playbackRate: 1 }],
        }),
      ).not.toThrow()
    })

    it('accepts multiple segments', () => {
      expect(() =>
        plugin.validatePayload({
          version: 1,
          mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
          segments: [validSegment, { ...validSegment, label: 'Solo', start: 20, end: 30 }],
        }),
      ).not.toThrow()
    })
  })
})
