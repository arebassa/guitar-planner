import type { ExecutionKeybindings, UserSettings } from '../model/user-settings.entity.js'

export interface UpdateSettingsData {
  keybindings?: Partial<ExecutionKeybindings>
}

export interface UserSettingsRepository {
  get(): Promise<UserSettings>
  update(data: UpdateSettingsData): Promise<UserSettings>
}
