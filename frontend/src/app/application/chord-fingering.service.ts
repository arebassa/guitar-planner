import { Injectable } from '@angular/core'
import type {
  CagedShapeLetter,
  ChordFingering,
  ChordFingeringData,
} from '../domain/chord-fingering'

@Injectable({ providedIn: 'root' })
export class ChordFingeringService {
  private base(chordId: string): string {
    return `/library/chords/${chordId}/fingerings`
  }

  async getAll(chordId: string): Promise<ChordFingering[]> {
    const res = await fetch(this.base(chordId))
    if (!res.ok) throw new Error('Failed to load fingerings')
    return res.json() as Promise<ChordFingering[]>
  }

  async create(
    chordId: string,
    data: {
      label: string
      fingeringData: ChordFingeringData
      cagedShape?: CagedShapeLetter | null
    },
  ): Promise<ChordFingering> {
    const res = await fetch(this.base(chordId), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok)
      throw Object.assign(new Error('Failed to create fingering'), { status: res.status })
    return res.json() as Promise<ChordFingering>
  }

  async update(
    chordId: string,
    id: string,
    data: {
      label?: string
      fingeringData?: ChordFingeringData
      cagedShape?: CagedShapeLetter | null
    },
  ): Promise<ChordFingering> {
    const res = await fetch(`${this.base(chordId)}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok)
      throw Object.assign(new Error('Failed to update fingering'), { status: res.status })
    return res.json() as Promise<ChordFingering>
  }

  async delete(chordId: string, id: string): Promise<void> {
    const res = await fetch(`${this.base(chordId)}/${id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('Failed to delete fingering')
  }
}
