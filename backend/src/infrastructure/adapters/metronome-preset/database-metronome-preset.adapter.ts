import { randomUUID } from 'crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  MetronomePresetRepository,
  CreateMetronomePresetData,
  UpdateMetronomePresetData,
} from '../../../domain/ports/metronome-preset.repository.js'
import type {
  MetronomePreset,
  MetronomeBeat,
  MetronomePresetMode,
  RampMode,
  RampTrigger,
} from '../../../domain/model/metronome-preset.entity.js'

type MetronomePresetRow = {
  id: string
  name: string
  mode: string
  timeSignature: string
  beats: unknown
  rampEnabled: boolean
  rampMode: string | null
  rampOffsetBpm: number | null
  startBpm: number | null
  maxBpm: number | null
  rampTrigger: string | null
  rampInterval: number | null
  rampIncrementBpm: number | null
  createdAt: Date
  updatedAt: Date
}

export class DatabaseMetronomePresetAdapter implements MetronomePresetRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateMetronomePresetData): Promise<MetronomePreset> {
    const row = await this.prisma.metronomePreset.create({
      data: {
        id: randomUUID(),
        name: data.name,
        mode: data.mode,
        timeSignature: data.timeSignature,
        beats: data.beats as unknown as Prisma.InputJsonValue,
        rampEnabled: data.rampEnabled ?? false,
        rampMode: data.rampMode ?? null,
        rampOffsetBpm: data.rampOffsetBpm ?? null,
        startBpm: data.startBpm ?? null,
        maxBpm: data.maxBpm ?? null,
        rampTrigger: data.rampTrigger ?? null,
        rampInterval: data.rampInterval ?? null,
        rampIncrementBpm: data.rampIncrementBpm ?? null,
      },
    })
    return this.toEntity(row)
  }

  async findAll(): Promise<MetronomePreset[]> {
    const rows = await this.prisma.metronomePreset.findMany({ orderBy: { name: 'asc' } })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<MetronomePreset | null> {
    const row = await this.prisma.metronomePreset.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateMetronomePresetData): Promise<MetronomePreset> {
    const row = await this.prisma.metronomePreset.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.mode !== undefined && { mode: data.mode }),
        ...(data.timeSignature !== undefined && { timeSignature: data.timeSignature }),
        ...(data.beats !== undefined && { beats: data.beats as unknown as Prisma.InputJsonValue }),
        ...(data.rampEnabled !== undefined && { rampEnabled: data.rampEnabled }),
        ...(data.rampMode !== undefined && { rampMode: data.rampMode }),
        ...(data.rampOffsetBpm !== undefined && { rampOffsetBpm: data.rampOffsetBpm }),
        ...(data.startBpm !== undefined && { startBpm: data.startBpm }),
        ...(data.maxBpm !== undefined && { maxBpm: data.maxBpm }),
        ...(data.rampTrigger !== undefined && { rampTrigger: data.rampTrigger }),
        ...(data.rampInterval !== undefined && { rampInterval: data.rampInterval }),
        ...(data.rampIncrementBpm !== undefined && { rampIncrementBpm: data.rampIncrementBpm }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.metronomePreset.delete({ where: { id } })
  }

  private toEntity(row: MetronomePresetRow): MetronomePreset {
    return {
      id: row.id,
      name: row.name,
      mode: row.mode as MetronomePresetMode,
      timeSignature: row.timeSignature,
      beats: row.beats as MetronomeBeat[],
      rampEnabled: row.rampEnabled,
      rampMode: row.rampMode as RampMode | null,
      rampOffsetBpm: row.rampOffsetBpm,
      startBpm: row.startBpm,
      maxBpm: row.maxBpm,
      rampTrigger: row.rampTrigger as RampTrigger | null,
      rampInterval: row.rampInterval,
      rampIncrementBpm: row.rampIncrementBpm,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
