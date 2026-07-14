import type {
  ExecutionKeybindings,
  GuitarProDisplayPreferences,
  UserSettings,
} from '../model/user-settings.entity.js'

export interface UpdateSettingsData {
  keybindings?: Partial<ExecutionKeybindings>
  guitarProDisplay?: Partial<GuitarProDisplayPreferences>
}

export interface UserSettingsRepository {
  get(): Promise<UserSettings>
  update(data: UpdateSettingsData): Promise<UserSettings>
}
