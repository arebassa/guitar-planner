import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  MetronomePreset,
  MetronomeBeat,
  MetronomePresetMode,
  RampMode,
  RampTrigger,
} from '../domain/metronome-preset'

export interface CreateMetronomePresetInput {
  name: string
  mode: MetronomePresetMode
  timeSignature: string
  beats: MetronomeBeat[]
  rampEnabled?: boolean
  rampMode?: RampMode | null
  rampOffsetBpm?: number | null
  startBpm?: number | null
  maxBpm?: number | null
  rampTrigger?: RampTrigger | null
  rampInterval?: number | null
  rampIncrementBpm?: number | null
}

@Injectable({ providedIn: 'root' })
export class MetronomePresetService {
  private readonly http = inject(HttpClient)
  private readonly base = '/metronome/presets'

  async getAll(): Promise<MetronomePreset[]> {
    return firstValueFrom(this.http.get<MetronomePreset[]>(this.base))
  }

  async getById(id: string): Promise<MetronomePreset> {
    return firstValueFrom(this.http.get<MetronomePreset>(`${this.base}/${id}`))
  }

  async create(data: CreateMetronomePresetInput): Promise<MetronomePreset> {
    return firstValueFrom(this.http.post<MetronomePreset>(this.base, data))
  }

  async update(id: string, data: Partial<CreateMetronomePresetInput>): Promise<MetronomePreset> {
    return firstValueFrom(this.http.put<MetronomePreset>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.base}/${id}`))
  }
}
