import type {
  UserSettingsRepository,
  UpdateSettingsData,
} from '../../domain/ports/user-settings.repository.js'
import type { UserSettings } from '../../domain/model/user-settings.entity.js'

export class UpdateSettings {
  constructor(private readonly repo: UserSettingsRepository) {}

  async execute(data: UpdateSettingsData): Promise<UserSettings> {
    return this.repo.update(data)
  }
}
