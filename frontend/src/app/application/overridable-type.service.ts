import { Injectable, inject } from '@angular/core'
import type { OverrideField, Overrides } from '../domain/config-overrides'
import { FRETBOARD_NOTES_OVERRIDE_FIELDS } from '../domain/fretboard-notes-override-fields'
import { SWEEP_OVERRIDE_FIELDS } from '../domain/sweep-override-fields'
import { TRIAD_SHAPES_OVERRIDE_FIELDS } from '../domain/triad-shapes-override-fields'
import { FretboardDrillService } from './fretboard-drill.service'
import { SweepDrillService } from './sweep-drill.service'
import { TriadShapeDrillService } from './triad-shape-drill.service'
import { DegreesDrillService } from './degrees-drill.service'
import { TriadDrillService } from './triad-drill.service'
import {
  CAGED_OVERRIDE_FIELDS,
  CHORD_CHANGES_OVERRIDE_FIELDS,
  CHORD_DRILL_OVERRIDE_FIELDS,
  CHORD_PROGRESSION_OVERRIDE_FIELDS,
  SIGHT_READING_OVERRIDE_FIELDS,
} from '../domain/tempo-override-fields'

export interface Inheritance {
  fields: OverrideField[]
  values: Overrides
}

/** Which Exercise types take overrides, and what a Variation inherits (ADR-0080). */
@Injectable({ providedIn: 'root' })
export class OverridableTypeService {
  private readonly fretboardDrills = inject(FretboardDrillService)
  private readonly sweepDrills = inject(SweepDrillService)
  private readonly triadShapeDrills = inject(TriadShapeDrillService)
  private readonly degreesDrills = inject(DegreesDrillService)
  private readonly triadDrills = inject(TriadDrillService)

  /** `null` for a type without overrides or an Exercise without library item. */
  async inheritedBy(
    type: string | null,
    payload: Record<string, unknown> | null,
  ): Promise<Inheritance | null> {
    if (!payload) return null
    const stated = payload['overrides'] as Overrides | undefined
    const library = (
      idField: string,
      fields: OverrideField[],
      load: (id: string) => Promise<object>,
    ) => {
      const id = payload[idField]
      return typeof id === 'string' ? { fields, load: () => load(id) } : null
    }
    const own = (fields: OverrideField[], values: object) => ({
      fields,
      load: async () => values,
    })
    const types: Record<string, () => ReturnType<typeof library>> = {
      fretboard_notes: () =>
        library('fretboardDrillId', FRETBOARD_NOTES_OVERRIDE_FIELDS, (id) =>
          this.fretboardDrills.getById(id),
        ),
      fretboard_sweep: () =>
        library('sweepDrillId', SWEEP_OVERRIDE_FIELDS, (id) => this.sweepDrills.getById(id)),
      triad_shapes: () =>
        library('triadShapeDrillId', TRIAD_SHAPES_OVERRIDE_FIELDS, (id) =>
          this.triadShapeDrills.getById(id),
        ),
      degree_changes: () =>
        library('degreesDrillId', CHORD_DRILL_OVERRIDE_FIELDS, (id) =>
          this.degreesDrills.getById(id),
        ),
      triad_changes: () =>
        library('triadDrillId', CHORD_DRILL_OVERRIDE_FIELDS, (id) => this.triadDrills.getById(id)),
      chord_changes: () =>
        own(CHORD_CHANGES_OVERRIDE_FIELDS, {
          beatsPerChord: 4,
          sequenceLength:
            (payload['randomConstraints'] as { sequenceLength?: number } | null)?.sequenceLength ??
            8,
        }),
      chord_progression: () => own(CHORD_PROGRESSION_OVERRIDE_FIELDS, { beatsPerChord: 4 }),
      caged: () =>
        own(CAGED_OVERRIDE_FIELDS, {
          advanceMode: payload['advanceMode'] ?? 'bpm',
          beatsPerShape: payload['beatsPerShape'] ?? 4,
        }),
      sight_reading: () => own(SIGHT_READING_OVERRIDE_FIELDS, { barCount: payload['barCount'] }),
    }
    const overridable = types[type ?? '']?.()
    if (!overridable) return null
    return { fields: overridable.fields, values: { ...(await overridable.load()), ...stated } }
  }
}
