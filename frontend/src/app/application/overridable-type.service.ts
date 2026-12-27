import { Injectable, inject } from '@angular/core'
import type { OverrideField, Overrides } from '../domain/config-overrides'
import { FRETBOARD_NOTES_OVERRIDE_FIELDS } from '../domain/fretboard-notes-override-fields'
import { SWEEP_OVERRIDE_FIELDS } from '../domain/sweep-override-fields'
import { TRIAD_SHAPES_OVERRIDE_FIELDS } from '../domain/triad-shapes-override-fields'
import { FretboardDrillService } from './fretboard-drill.service'
import { SweepDrillService } from './sweep-drill.service'
import { TriadShapeDrillService } from './triad-shape-drill.service'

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

  /** `null` for a type without overrides or an Exercise without library item. */
  async inheritedBy(
    type: string | null,
    payload: Record<string, unknown> | null,
  ): Promise<Inheritance | null> {
    const types: Record<
      string,
      { idField: string; fields: OverrideField[]; load: (id: string) => Promise<object> }
    > = {
      fretboard_notes: {
        idField: 'fretboardDrillId',
        fields: FRETBOARD_NOTES_OVERRIDE_FIELDS,
        load: (id) => this.fretboardDrills.getById(id),
      },
      fretboard_sweep: {
        idField: 'sweepDrillId',
        fields: SWEEP_OVERRIDE_FIELDS,
        load: (id) => this.sweepDrills.getById(id),
      },
      triad_shapes: {
        idField: 'triadShapeDrillId',
        fields: TRIAD_SHAPES_OVERRIDE_FIELDS,
        load: (id) => this.triadShapeDrills.getById(id),
      },
    }
    const overridable = types[type ?? '']
    const id = overridable && payload?.[overridable.idField]
    if (!overridable || typeof id !== 'string') return null
    return {
      fields: overridable.fields,
      values: {
        ...(await overridable.load(id)),
        ...(payload!['overrides'] as Overrides | undefined),
      },
    }
  }
}
