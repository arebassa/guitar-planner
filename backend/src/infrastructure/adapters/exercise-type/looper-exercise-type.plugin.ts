import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { array, integer, nullableString, object, oneOfValues, version } from './json-schema.js'

const MEDIA_ORIGINS = ['uploaded', 'external_url', 'youtube'] as const
const MEDIA_KINDS = ['audio', 'video'] as const
const MIN_PLAYBACK_RATE = 0.25
const MAX_PLAYBACK_RATE = 2

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/** Mirrors guitar_pro's filePath/url split (ADR-0051, see
 *  specs/ui/looper-exercise-form.spec.md's Payload section) — the 'uploaded'
 *  origin persists an internal `filePath` (needed to delete/replace the file
 *  on disk), never a directly-fetchable `url`; `url` is computed on every
 *  read by the route layer (`withLooperUrl`), never sent by the client. A
 *  new/staged upload legitimately has an empty `filePath` until the
 *  dedicated upload endpoint runs after creation, same as guitar_pro. */
function validateMediaSource(value: unknown): void {
  if (typeof value !== 'object' || value === null) {
    fail('mediaSource must be an object')
  }
  const m = value as Record<string, unknown>

  if (!MEDIA_ORIGINS.includes(m['origin'] as (typeof MEDIA_ORIGINS)[number])) {
    fail('mediaSource.origin must be one of: ' + MEDIA_ORIGINS.join(', '))
  }
  const origin = m['origin'] as (typeof MEDIA_ORIGINS)[number]

  if (!MEDIA_KINDS.includes(m['mediaKind'] as (typeof MEDIA_KINDS)[number])) {
    fail('mediaSource.mediaKind must be one of: ' + MEDIA_KINDS.join(', '))
  }
  if (origin === 'youtube' && m['mediaKind'] !== 'video') {
    fail('mediaSource.mediaKind must be "video" when origin is "youtube"')
  }

  if (origin === 'uploaded') {
    if (m['filePath'] !== undefined && typeof m['filePath'] !== 'string') {
      fail('mediaSource.filePath must be a string')
    }
  } else {
    if (typeof m['url'] !== 'string' || m['url'].trim() === '') {
      fail(`mediaSource.url is required when origin is "${origin}"`)
    }
  }
}

function validateSegments(value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) {
    fail('segments must be a non-empty array')
  }
  for (const segment of value) {
    if (typeof segment !== 'object' || segment === null) {
      fail('Each segment must be an object')
    }
    const s = segment as Record<string, unknown>

    if (s['label'] !== undefined && s['label'] !== null && typeof s['label'] !== 'string') {
      fail('segment.label must be a string or null')
    }
    if (typeof s['start'] !== 'number' || s['start'] < 0) {
      fail('segment.start must be a number ≥ 0')
    }
    if (typeof s['end'] !== 'number' || s['end'] <= (s['start'] as number)) {
      fail('segment.end must be a number greater than segment.start')
    }
    if (s['repeatCount'] !== 'infinite') {
      if (
        typeof s['repeatCount'] !== 'number' ||
        !Number.isInteger(s['repeatCount']) ||
        s['repeatCount'] < 1
      ) {
        fail('segment.repeatCount must be a positive integer or "infinite"')
      }
    }
    if (
      typeof s['playbackRate'] !== 'number' ||
      s['playbackRate'] < MIN_PLAYBACK_RATE ||
      s['playbackRate'] > MAX_PLAYBACK_RATE
    ) {
      fail(
        `segment.playbackRate must be a number between ${MIN_PLAYBACK_RATE} and ${MAX_PLAYBACK_RATE}`,
      )
    }
  }
}

export class LooperExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.LOOPER

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('looper payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('looper payload version must be 1')
    }

    validateMediaSource(p['mediaSource'])
    validateSegments(p['segments'])
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description:
        'Loop fragments of an external audio or video. Only external URL and YouTube sources can be created without uploading a file.',
      payloadSchema: object(['version', 'mediaSource', 'segments'], {
        version: version(1),
        mediaSource: {
          ...object(['origin', 'mediaKind', 'url'], {
            origin: oneOfValues('external_url', 'youtube'),
            mediaKind: oneOfValues(...MEDIA_KINDS),
            url: { type: 'string', minLength: 1 },
          }),
          if: { properties: { origin: { const: 'youtube' } } },
          then: { properties: { mediaKind: { const: 'video' } } },
        },
        segments: array(
          object(['start', 'end', 'repeatCount', 'playbackRate'], {
            label: nullableString,
            start: { type: 'number', minimum: 0, description: 'Seconds' },
            end: { type: 'number', description: 'Seconds, greater than start' },
            repeatCount: { anyOf: [integer(1), { const: 'infinite' }] },
            playbackRate: {
              type: 'number',
              minimum: MIN_PLAYBACK_RATE,
              maximum: MAX_PLAYBACK_RATE,
            },
          }),
          1,
        ),
      }),
      example: {
        version: 1,
        mediaSource: {
          origin: 'youtube',
          mediaKind: 'video',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        },
        segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
      },
      payloadRequired: true,
      references: [],
    }
  }
}
