import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'
import { ALL_STRINGS, noteAt, type Position } from '../../domain/model/fretboard-zone.js'
import type { Config } from '../../domain/model/overridable-config.js'
import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import {
  resolveFretboardConfig,
  type NoteSources,
} from '../../domain/services/fretboard-config.service.js'

/** What a drill starts from when the preview names none. */
const WHOLE_NECK: Config = {
  fretFrom: 0,
  fretTo: 12,
  strings: ALL_STRINGS,
  allowedNotes: [...CHROMATIC_NOTES],
  noteCount: null,
  timer: { mode: 'free' },
  answerMode: { mode: 'all_chromatic' },
  onWrongAnswer: 'auto_advance',
}

export interface PreviewFretboardInput {
  fretboardDrillId?: string
  overrides?: Record<string, unknown>
  variationOverrides?: Record<string, unknown>
}

/** The positions and settings an Exercise would have, before saving anything. */
export class PreviewFretboard {
  constructor(
    private readonly drills: FretboardDrillRepository,
    private readonly noteSources: NoteSources,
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
      this.noteSources,
    )
    const { positions, ...settings } = config
    return {
      total: (positions as Position[]).length,
      positions: (positions as Position[]).map((p) => ({ ...p, note: noteAt(p) })),
      config: settings,
    }
  }
}
