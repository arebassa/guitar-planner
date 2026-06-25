import type { PrismaClient } from '@prisma/client'
import type {
  UserSettingsRepository,
  UpdateSettingsData,
} from '../../../domain/ports/user-settings.repository.js'
import {
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type UserSettings,
} from '../../../domain/model/user-settings.entity.js'

const DEFAULT_LEVEL = 'beginner'

export class DatabaseSettingsAdapter implements UserSettingsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async get(): Promise<UserSettings> {
    const row = await this.prisma.userSettings.findFirst()
    if (!row) {
      const created = await this.prisma.userSettings.create({
        data: { level: DEFAULT_LEVEL },
      })
      return this.toEntity(created)
    }
    return this.toEntity(row)
  }

  async update(data: UpdateSettingsData): Promise<UserSettings> {
    const current = await this.get()
    const existingKeybindings = current.keybindings ?? DEFAULT_KEYBINDINGS
    const merged: ExecutionKeybindings = data.keybindings
      ? { ...existingKeybindings, ...data.keybindings }
      : existingKeybindings
    const row = await this.prisma.userSettings.update({
      where: { id: current.id },
      data: { keybindings: merged as unknown as Record<string, string> },
    })
    return this.toEntity(row)
  }

  private toEntity(row: {
    id: string
    level: string
    weeklyGoalCount: number
    defaultBpmProgressionStep: number
    weakPointExecutionCount: number
    masteryThreshold: number
    importBackupRetention: number
    defaultOptimalTemplateId: string | null
    keybindings: unknown
    createdAt: Date
    updatedAt: Date
  }): UserSettings {
    return {
      id: row.id,
      level: row.level,
      weeklyGoalCount: row.weeklyGoalCount,
      defaultBpmProgressionStep: row.defaultBpmProgressionStep,
      weakPointExecutionCount: row.weakPointExecutionCount,
      masteryThreshold: row.masteryThreshold,
      importBackupRetention: row.importBackupRetention,
      defaultOptimalTemplateId: row.defaultOptimalTemplateId,
      keybindings: (row.keybindings as ExecutionKeybindings | null) ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
