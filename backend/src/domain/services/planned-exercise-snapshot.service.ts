import { ExerciseConfigService } from './exercise-config.service.js'
import type { ChordProgressionExerciseService } from './chord-progression-exercise.service.js'
import type { FretboardDrillRepository } from '../ports/fretboard-drill.repository.js'
import type { FileStoragePort } from '../ports/file-storage.port.js'
import type { StrummingPatternRepository } from '../ports/strumming-pattern.repository.js'
import { strummingPatternIdOf } from './variation-strumming-pattern.service.js'

export interface SnapshotPayloadDeps {
  fretboardDrillRepo?: FretboardDrillRepository
  storage?: FileStoragePort
  strummingPatternRepo?: StrummingPatternRepository
  configs?: ExerciseConfigService
  progressions?: ChordProgressionExerciseService
}

/**
 * Resolves an Exercise's stored payload into the fully self-contained form a
 * PlannedExercise's Functional Snapshot needs — denormalizing a referenced
 * library entity (fretboard_notes) or computing a public URL for a stored
 * file (guitar_pro, looper), since the execution shell only ever sees
 * snapshotPayload, never a live GET /exercises/:id response. Shared by
 * GeneratePractice and StartQuickPractice (ADR-0067) — every path that
 * creates a PlannedExercise needs the same resolution, not just Template
 * generation.
 */
export async function buildSnapshotPayload(
  type: string,
  payload: Record<string, unknown> | undefined,
  deps: SnapshotPayloadDeps,
  variationPayload?: Record<string, unknown>,
): Promise<Record<string, unknown> | undefined> {
  // ADR-0076: the Practice keeps its own copy of the effective pattern (the
  // Variation's, else the Exercise's), so later library edits don't reach it.
  if (type === 'strumming' && deps.strummingPatternRepo) {
    for (const source of [variationPayload, payload]) {
      const id = strummingPatternIdOf(source)
      const pattern = id ? await deps.strummingPatternRepo.findById(id) : null
      if (pattern) return { version: 2, strummingPatternId: id, strummingPattern: pattern }
    }
  }

  // ADR-0085: sequence, fingerings, pattern and initial key, frozen.
  if (type === 'chord_progression' && payload && deps.progressions) {
    return deps.progressions.freeze(payload, variationPayload)
  }

  // ADR-0080, ADR-0081: resolved settings and eligible positions, frozen.
  if (type === 'fretboard_notes' && payload && deps.fretboardDrillRepo) {
    const configs = deps.configs ?? new ExerciseConfigService(deps.fretboardDrillRepo)
    const resolved = await configs.resolve(type, payload, variationPayload)
    if (resolved) return { version: 1, ...resolved.config }
  }

  // ADR-0080: the other types run from the settings resolved now, so later
  // library edits don't reach the Practice.
  if (type !== 'fretboard_notes' && payload && deps.configs) {
    const resolved = await deps.configs.resolve(type, payload, variationPayload)
    if (resolved) {
      const { overrides: _overrides, ...rest } = payload
      return { ...rest, config: { ...resolved.item, ...resolved.config } }
    }
  }

  // guitar_pro's filePath is a raw filesystem path — never fetchable by the
  // browser directly (see exercise.routes.ts's withGuitarProUrl). The
  // Functional Snapshot needs the same computed public url, since the
  // execution component only ever sees snapshotPayload, not a live GET
  // /exercises/:id response.
  if (type === 'guitar_pro' && payload && deps.storage) {
    const filePath = payload['filePath']
    if (typeof filePath === 'string' && filePath) {
      return { ...payload, url: deps.storage.buildPublicUrl(filePath) }
    }
  }

  // Same reasoning as guitar_pro above, but the filePath lives one level
  // deeper on 'uploaded' Media Sources (see exercise.routes.ts's
  // withLooperUrl) — external_url/youtube already carry a directly usable
  // url, nothing to compute for those.
  if (type === 'looper' && payload && deps.storage) {
    const mediaSource = payload['mediaSource'] as Record<string, unknown> | undefined
    if (mediaSource?.['origin'] === 'uploaded') {
      const filePath = mediaSource['filePath']
      if (typeof filePath === 'string' && filePath) {
        return {
          ...payload,
          mediaSource: { ...mediaSource, url: deps.storage.buildPublicUrl(filePath) },
        }
      }
    }
  }

  return payload ?? undefined
}
