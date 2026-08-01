import type { PrismaClient } from '@prisma/client'
import type {
  UserSettingsRepository,
  UpdateSettingsData,
} from '../../../domain/ports/user-settings.repository.js'
import {
  DEFAULT_GUITAR_PRO_DISPLAY,
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
  type InstructionsGatePreference,
  type UserSettings,
} from '../../../domain/model/user-settings.entity.js'

const DEFAULT_LEVEL = 'beginner'
const DEFAULT_METRONOME_PRESET_NAME = 'Click básico'

export class DatabaseSettingsAdapter implements UserSettingsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async get(): Promise<UserSettings> {
    const row = await this.prisma.userSettings.findFirst()
    if (!row) {
      // Seeded default preset (ADR-0064) — never silent by default. A no-op
      // when it hasn't been seeded yet (migrate-before-seed ordering on a
      // fresh install); the migration's own backfill covers rows that
      // already existed when the metronome settings columns were added.
      const defaultPreset = await this.prisma.metronomePreset.findFirst({
        where: { name: DEFAULT_METRONOME_PRESET_NAME },
      })
      const created = await this.prisma.userSettings.create({
        data: { level: DEFAULT_LEVEL, defaultMetronomePresetId: defaultPreset?.id ?? null },
      })
      return this.toEntity(created)
    }
    return this.toEntity(row)
  }

  async update(data: UpdateSettingsData): Promise<UserSettings> {
    const current = await this.get()
    const existingKeybindings = current.keybindings ?? DEFAULT_KEYBINDINGS
    const mergedKeybindings: ExecutionKeybindings = data.keybindings
      ? { ...existingKeybindings, ...data.keybindings }
      : existingKeybindings
    const existingGuitarProDisplay = current.guitarProDisplay ?? DEFAULT_GUITAR_PRO_DISPLAY
    const mergedGuitarProDisplay: GuitarProDisplayPreferences = data.guitarProDisplay
      ? { ...existingGuitarProDisplay, ...data.guitarProDisplay }
      : existingGuitarProDisplay

    const updateData: Record<string, unknown> = {
      keybindings: mergedKeybindings as unknown as Record<string, string>,
      guitarProDisplay: mergedGuitarProDisplay as unknown as Record<
        string,
        string | number | boolean
      >,
    }
    if (data.defaultMetronomePresetId !== undefined)
      updateData['defaultMetronomePresetId'] = data.defaultMetronomePresetId
    if (data.metronomeVolume !== undefined) updateData['metronomeVolume'] = data.metronomeVolume
    if (data.metronomeMuted !== undefined) updateData['metronomeMuted'] = data.metronomeMuted
    if (data.instructionsGatePreference !== undefined)
      updateData['instructionsGatePreference'] = data.instructionsGatePreference

    const row = await this.prisma.userSettings.update({
      where: { id: current.id },
      data: updateData,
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
    guitarProDisplay: unknown
    defaultMetronomePresetId: string | null
    metronomeVolume: number
    metronomeMuted: boolean
    instructionsGatePreference: string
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
      guitarProDisplay: (row.guitarProDisplay as GuitarProDisplayPreferences | null) ?? null,
      defaultMetronomePresetId: row.defaultMetronomePresetId,
      metronomeVolume: row.metronomeVolume,
      metronomeMuted: row.metronomeMuted,
      instructionsGatePreference: row.instructionsGatePreference as InstructionsGatePreference,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
