import { EXERCISE_TYPE } from '../model/exercise-type.js'
import { FRETBOARD_NOTES_CONFIG } from '../model/fretboard-notes-config.js'
import {
  overridesOf,
  resolveConfig,
  type Config,
  type ConfigSource,
  type OverridableConfig,
} from '../model/overridable-config.js'
import type { FretboardDrillRepository } from '../ports/fretboard-drill.repository.js'
import type { SweepDrillRepository } from '../ports/sweep-drill.repository.js'
import type { TriadShapeDrillRepository } from '../ports/triad-shape-drill.repository.js'
import type { DegreesDrillRepository } from '../ports/degrees-drill.repository.js'
import type { TriadDrillRepository } from '../ports/triad-drill.repository.js'
import type { SpiderwalkDrillRepository } from '../ports/spiderwalk-drill.repository.js'
import {
  CAGED_CONFIG,
  CHORD_CHANGES_CONFIG,
  CHORD_DRILL_CONFIG,
  CHORD_PROGRESSION_CONFIG,
  SIGHT_READING_CONFIG,
  SPIDERWALK_CONFIG,
} from '../model/tempo-configs.js'
import { resolveFretboardConfig, type FretboardSources } from './fretboard-config.service.js'
import { FRETBOARD_SWEEP_CONFIG } from '../model/sweep-config.js'
import { TRIAD_SHAPES_CONFIG } from '../model/triad-shapes-config.js'

export interface ResolvedConfig {
  config: Config
  sources: Record<string, ConfigSource>
  /** What the settings start from: the library item, or the type's defaults. */
  item: object
}

interface OverridableType {
  definition: OverridableConfig
  load: (payload: Record<string, unknown>) => Promise<object | null>
  /** The Exercise states these settings itself; only a Variation overrides them. */
  variationOnly?: boolean
  /** For types whose settings need more than field-by-field inheritance. */
  resolve?: (
    library: Config,
    exercisePayload: Record<string, unknown>,
    variationPayload: Record<string, unknown> | undefined,
  ) => Promise<{ config: Config; sources: Record<string, ConfigSource> }>
}

export interface DrillRepositories {
  sweep?: SweepDrillRepository
  triadShapes?: TriadShapeDrillRepository
  degrees?: DegreesDrillRepository
  triad?: TriadDrillRepository
  spiderwalk?: SpiderwalkDrillRepository
  /** Not drills: what else a fretboard configuration may point at. */
  presets?: FretboardSources['presets']
  scales?: FretboardSources['scales']
  chordFingerings?: FretboardSources['chordFingerings']
}

interface FindsById {
  findById: (id: string) => Promise<object | null>
}

function libraryType(
  definition: OverridableConfig,
  idField: string,
  repo: FindsById,
): OverridableType {
  return {
    definition,
    load: async (payload) => {
      const id = payload[idField]
      return typeof id === 'string' ? repo.findById(id) : null
    },
  }
}

/** Types whose settings live in the Exercise payload itself. */
const PAYLOAD_TYPES: Record<string, OverridableType> = {
  [EXERCISE_TYPE.CHORD_CHANGES]: {
    definition: CHORD_CHANGES_CONFIG,
    load: async (payload) => {
      const random = payload['randomConstraints'] as { sequenceLength?: number } | null | undefined
      return { beatsPerChord: 4, sequenceLength: random?.sequenceLength ?? 8 }
    },
  },
  [EXERCISE_TYPE.CHORD_PROGRESSION]: {
    definition: CHORD_PROGRESSION_CONFIG,
    load: async () => ({ beatsPerChord: 4 }),
  },
  [EXERCISE_TYPE.CAGED]: {
    definition: CAGED_CONFIG,
    load: async (payload) => ({
      advanceMode: payload['advanceMode'] ?? 'bpm',
      beatsPerShape: payload['beatsPerShape'] ?? 4,
    }),
    variationOnly: true,
  },
  [EXERCISE_TYPE.SIGHT_READING]: {
    definition: SIGHT_READING_CONFIG,
    load: async (payload) => ({ barCount: payload['barCount'] }),
    variationOnly: true,
  },
}

/** Which Exercise types take `overrides`, and what they are applied to. */
export class ExerciseConfigService {
  private readonly types: Record<string, OverridableType>

  constructor(fretboardDrillRepo: FretboardDrillRepository, drills: DrillRepositories = {}) {
    const libraries: [string, OverridableConfig, string, FindsById | undefined][] = [
      [
        EXERCISE_TYPE.FRETBOARD_NOTES,
        FRETBOARD_NOTES_CONFIG,
        'fretboardDrillId',
        fretboardDrillRepo,
      ],
      [EXERCISE_TYPE.FRETBOARD_SWEEP, FRETBOARD_SWEEP_CONFIG, 'sweepDrillId', drills.sweep],
      [EXERCISE_TYPE.TRIAD_SHAPES, TRIAD_SHAPES_CONFIG, 'triadShapeDrillId', drills.triadShapes],
      [EXERCISE_TYPE.DEGREE_CHANGES, CHORD_DRILL_CONFIG, 'degreesDrillId', drills.degrees],
      [EXERCISE_TYPE.TRIAD_CHANGES, CHORD_DRILL_CONFIG, 'triadDrillId', drills.triad],
      [EXERCISE_TYPE.SPIDERWALK, SPIDERWALK_CONFIG, 'spiderwalkDrillId', drills.spiderwalk],
    ]
    this.types = { ...PAYLOAD_TYPES }
    for (const [type, definition, idField, repo] of libraries) {
      if (!repo) continue
      this.types[type] = libraryType(definition, idField, repo)
      if (type === EXERCISE_TYPE.FRETBOARD_NOTES) {
        this.types[type].resolve = (library, exercise, variation) =>
          resolveFretboardConfig(library, exercise, variation, drills)
      }
    }
  }

  /** `null` when the type takes no overrides or its library item is gone. */
  async resolve(
    type: string,
    exercisePayload: Record<string, unknown> | undefined,
    variationPayload?: Record<string, unknown>,
  ): Promise<ResolvedConfig | null> {
    const overridable = this.types[type]
    if (!overridable || !exercisePayload) return null
    const library = await overridable.load(exercisePayload)
    if (!library) return null
    const resolved = overridable.resolve
      ? await overridable.resolve(library as Config, exercisePayload, variationPayload)
      : resolveConfig(overridable.definition, library as Config, exercisePayload, variationPayload)
    return { ...resolved, item: library }
  }

  /** Refuses overrides that are malformed, misplaced or inconsistent. */
  async validate(
    type: string,
    exercisePayload: Record<string, unknown> | undefined,
    variationPayload?: Record<string, unknown>,
  ): Promise<void> {
    const overridable = this.types[type]
    if (!overridable) {
      if (variationPayload?.['overrides'] !== undefined) {
        throw Object.assign(new Error(`Exercise type "${type}" takes no overrides`), {
          status: 422,
        })
      }
      return
    }
    if (overridable.variationOnly && exercisePayload?.['overrides'] !== undefined) {
      throw Object.assign(
        new Error(`Exercise type "${type}" states its settings directly, without overrides`),
        { status: 422 },
      )
    }
    overridesOf(overridable.definition, exercisePayload)
    overridesOf(overridable.definition, variationPayload)
    await this.resolve(type, exercisePayload, variationPayload)
  }
}
