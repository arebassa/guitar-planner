import { noteAt, type Position } from '../../domain/model/fretboard-zone.js'
import type { Config } from '../../domain/model/overridable-config.js'
import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import {
  resolveFretboardConfig,
  WHOLE_NECK,
  type FretboardSources,
} from '../../domain/services/fretboard-config.service.js'

export interface PreviewFretboardInput {
  fretboardDrillId?: string
  overrides?: Record<string, unknown>
  variationOverrides?: Record<string, unknown>
}

/** The positions and settings an Exercise would have, before saving anything. */
export class PreviewFretboard {
  constructor(
    private readonly drills: FretboardDrillRepository,
    private readonly sources: FretboardSources,
  ) {}

  async execute({ fretboardDrillId, overrides, variationOverrides }: PreviewFretboardInput) {
    const drill = fretboardDrillId ? await this.drills.findById(fretboardDrillId) : null
    if (fretboardDrillId && !drill) {
      throw Object.assign(new Error('Fretboard drill not found'), { status: 404 })
    }
    const { config } = await resolveFretboardConfig(
      (drill as Config | null) ?? WHOLE_NECK,
      { overrides },
      { overrides: variationOverrides },
      this.sources,
    )
    const { positions, ...settings } = config
    return {
      total: (positions as Position[]).length,
      positions: (positions as Position[]).map((p) => ({ ...p, note: noteAt(p) })),
      config: settings,
    }
  }
}
