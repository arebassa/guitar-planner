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
import { FRETBOARD_SWEEP_CONFIG } from '../model/sweep-config.js'
import { TRIAD_SHAPES_CONFIG } from '../model/triad-shapes-config.js'

export interface ResolvedConfig {
  config: Config
  sources: Record<string, ConfigSource>
  /** Name of the library item the settings start from. */
  itemName: string
}

interface OverridableType {
  definition: OverridableConfig
  /** Payload field holding the id of the library item. */
  idField: string
  load: (id: string) => Promise<object | null>
}

/** Which Exercise types take `overrides`, and what they are applied to. */
export class ExerciseConfigService {
  private readonly types: Record<string, OverridableType>

  constructor(
    fretboardDrillRepo: FretboardDrillRepository,
    sweepDrillRepo?: SweepDrillRepository,
    triadShapeDrillRepo?: TriadShapeDrillRepository,
  ) {
    this.types = {
      [EXERCISE_TYPE.FRETBOARD_NOTES]: {
        definition: FRETBOARD_NOTES_CONFIG,
        idField: 'fretboardDrillId',
        load: (id) => fretboardDrillRepo.findById(id),
      },
      ...(sweepDrillRepo && {
        [EXERCISE_TYPE.FRETBOARD_SWEEP]: {
          definition: FRETBOARD_SWEEP_CONFIG,
          idField: 'sweepDrillId',
          load: (id: string) => sweepDrillRepo.findById(id),
        },
      }),
      ...(triadShapeDrillRepo && {
        [EXERCISE_TYPE.TRIAD_SHAPES]: {
          definition: TRIAD_SHAPES_CONFIG,
          idField: 'triadShapeDrillId',
          load: (id: string) => triadShapeDrillRepo.findById(id),
        },
      }),
    }
  }

  /** `null` when the type takes no overrides or its library item is gone. */
  async resolve(
    type: string,
    exercisePayload: Record<string, unknown> | undefined,
    variationPayload?: Record<string, unknown>,
  ): Promise<ResolvedConfig | null> {
    const overridable = this.types[type]
    const id = overridable && exercisePayload?.[overridable.idField]
    if (!overridable || typeof id !== 'string') return null
    const library = await overridable.load(id)
    if (!library) return null
    const resolved = resolveConfig(
      overridable.definition,
      library as Config,
      exercisePayload,
      variationPayload,
    )
    return { ...resolved, itemName: (library as { name: string }).name }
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
    overridesOf(overridable.definition, exercisePayload)
    overridesOf(overridable.definition, variationPayload)
    await this.resolve(type, exercisePayload, variationPayload)
  }
}
