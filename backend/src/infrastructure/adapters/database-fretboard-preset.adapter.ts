import type { Prisma, PrismaClient } from '@prisma/client'
import type {
  CustomPreset,
  CustomPresetChanges,
  FretboardPresetRepository,
  NewCustomPreset,
} from '../../domain/ports/fretboard-preset.repository.js'

export class DatabaseFretboardPresetAdapter implements FretboardPresetRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<CustomPreset[]> {
    const rows = await this.prisma.fretboardPreset.findMany({ orderBy: { createdAt: 'asc' } })
    return rows as unknown as CustomPreset[]
  }

  async findById(id: string): Promise<CustomPreset | null> {
    const row = await this.prisma.fretboardPreset.findUnique({ where: { id } })
    return row as unknown as CustomPreset | null
  }

  async create(data: NewCustomPreset): Promise<CustomPreset> {
    const row = await this.prisma.fretboardPreset.create({
      data: { ...data, definition: data.definition as Prisma.InputJsonValue },
    })
    return row as unknown as CustomPreset
  }

  async update(id: string, changes: CustomPresetChanges): Promise<CustomPreset> {
    const row = await this.prisma.fretboardPreset.update({
      where: { id },
      data: { ...changes, definition: changes.definition as Prisma.InputJsonValue | undefined },
    })
    return row as unknown as CustomPreset
  }
}
