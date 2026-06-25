import type { UserSettingsRepository } from '../../domain/ports/user-settings.repository.js'
import type { UserSettings } from '../../domain/model/user-settings.entity.js'

export class GetSettings {
  constructor(private readonly repo: UserSettingsRepository) {}

  async execute(): Promise<UserSettings> {
    return this.repo.get()
  }
}
