import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  ExecutionKeybindings,
  GuitarProDisplayPreferences,
  InstructionsGatePreference,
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

  /** The Ajustes page's single combined save — keybindings, the
   *  Instructions Gate preference, and the metronome section (default
   *  preset, volume, mute) are unrelated settings, but the page has one
   *  Guardar button for all three, so one PATCH covers all three. */
  updateSettingsPage(data: {
    keybindings: Partial<ExecutionKeybindings>
    instructionsGatePreference: InstructionsGatePreference
    defaultMetronomePresetId: string | null
    metronomeVolume: number
    metronomeMuted: boolean
  }): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', data))
  }

  updateGuitarProDisplay(
    guitarProDisplay: Partial<GuitarProDisplayPreferences>,
  ): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', { guitarProDisplay }))
  }

  /** Single-field patches for the execution widget's own mute/volume
   *  controls — distinct from `updateSettingsPage` above (the Ajustes
   *  page's explicit-save draft, which always sends every field together).
   *  The backend's `PATCH /settings` already applies each of the three
   *  metronome fields independently when present in the body. */
  updateMetronomeMuted(metronomeMuted: boolean): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', { metronomeMuted }))
  }

  updateMetronomeVolume(metronomeVolume: number): Promise<UserSettings> {
    return firstValueFrom(this.http.patch<UserSettings>('/settings', { metronomeVolume }))
  }
}
