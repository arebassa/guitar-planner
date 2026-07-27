import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  ExecutionKeybindings,
  GuitarProDisplayPreferences,
  UserSettings,
} from '../domain/user-settings'

export interface UpdateKeybindingsPayload {
  keybindings: Partial<ExecutionKeybindings>
}

@Injectable({ providedIn: 'root' })
export class UserSettingsService {
  private readonly http = inject(HttpClient)

  get(): Promise<UserSettings> {
    return firstValueFrom(this.http.get<UserSettings>('/settings'))
  }

  updateKeybindings(keybindings: Partial<ExecutionKeybindings>): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', { keybindings }))
  }

  updateGuitarProDisplay(
    guitarProDisplay: Partial<GuitarProDisplayPreferences>,
  ): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', { guitarProDisplay }))
  }

  updateMetronomeSettings(data: {
    defaultMetronomePresetId: string | null
    metronomeVolume: number
    metronomeMuted: boolean
  }): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', data))
  }
}
