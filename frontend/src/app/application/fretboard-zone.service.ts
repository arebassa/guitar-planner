import { HttpClient } from '@angular/common/http'
import { Injectable, inject } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import type { FretPosition } from '../domain/fretboard-zone'

export interface FretboardPreset {
  id: string
  kind: 'zone' | 'practice'
  name: string
  factory: boolean
}

export interface FretboardPreviewRequest {
  fretboardDrillId: string
  overrides?: Record<string, unknown>
  variationOverrides?: Record<string, unknown>
}

export interface FretboardPreview {
  total: number
  positions: FretPosition[]
}

@Injectable({ providedIn: 'root' })
export class FretboardZoneService {
  private readonly http = inject(HttpClient)

  presets(): Promise<FretboardPreset[]> {
    return firstValueFrom(this.http.get<FretboardPreset[]>('/fretboard/presets'))
  }

  createPreset(
    preset: { kind: 'zone' | 'practice'; name: string } & Record<string, unknown>,
  ): Promise<FretboardPreset> {
    return firstValueFrom(this.http.post<FretboardPreset>('/fretboard/presets', preset))
  }

  preview(request: FretboardPreviewRequest): Promise<FretboardPreview> {
    return firstValueFrom(this.http.post<FretboardPreview>('/fretboard/preview', request))
  }
}
