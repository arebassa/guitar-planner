import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { object, version } from './json-schema.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class GuitarProExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.GUITAR_PRO

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('guitar_pro payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('guitar_pro payload version must be 1')
    }

    // The Guitar Pro file is uploaded via a dedicated endpoint after the
    // exercise is created, then patched into the payload — so filePath/
    // originalFilename/trackIndex are absent (or empty) at create time.
    if (p['filePath'] !== undefined && typeof p['filePath'] !== 'string') {
      fail('filePath must be a string')
    }
    if (p['originalFilename'] !== undefined && typeof p['originalFilename'] !== 'string') {
      fail('originalFilename must be a string')
    }
    if (p['trackIndex'] !== undefined && typeof p['trackIndex'] !== 'number') {
      fail('trackIndex must be a number')
    }
    if (p['artist'] !== undefined && p['artist'] !== null && typeof p['artist'] !== 'string') {
      fail('artist must be a string or null')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, filePath: '', originalFilename: '', trackIndex: 0, artist: null }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Play along with a Guitar Pro file.',
      payloadSchema: object(['version'], { version: version(1) }),
      example: { version: 1 },
      payloadRequired: true,
      references: [],
      unavailableReason: 'Needs a file upload, which is not supported yet.',
    }
  }
}
