import type {
  ExecutionKeybindings,
  GuitarProDisplayPreferences,
  InstructionsGatePreference,
  UserSettings,
} from '../model/user-settings.entity.js'

export interface UpdateSettingsData {
  keybindings?: Partial<ExecutionKeybindings>
  guitarProDisplay?: Partial<GuitarProDisplayPreferences>
  defaultMetronomePresetId?: string | null
  metronomeVolume?: number
  metronomeMuted?: boolean
  instructionsGatePreference?: InstructionsGatePreference
}

export interface UserSettingsRepository {
  get(): Promise<UserSettings>
  update(data: UpdateSettingsData): Promise<UserSettings>
}
