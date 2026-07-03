import type { PrismaClient } from '@prisma/client'
import type {
  DegreesDrillRepository,
  CreateDegreesDrillData,
  UpdateDegreesDrillData,
} from '../../../domain/ports/degrees-drill.repository.js'
import type { DegreesDrill, AdvanceMode } from '../../../domain/model/degrees-drill.entity.js'

export class DatabaseDegreesDrillAdapter implements DegreesDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateDegreesDrillData): Promise<DegreesDrill> {
    const row = await this.prisma.degreesDrill.create({
      data: {
        name: data.name,
        scaleId: data.scaleId,
        selectedDegrees: data.selectedDegrees,
        sequenceLength: data.sequenceLength,
        advanceMode: data.advanceMode,
        beatsPerChord: data.beatsPerChord,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<DegreesDrill[]> {
    const rows = await this.prisma.degreesDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<DegreesDrill | null> {
    const row = await this.prisma.degreesDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateDegreesDrillData): Promise<DegreesDrill> {
    const row = await this.prisma.degreesDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.scaleId !== undefined && { scaleId: data.scaleId }),
        ...(data.selectedDegrees !== undefined && { selectedDegrees: data.selectedDegrees }),
        ...(data.sequenceLength !== undefined && { sequenceLength: data.sequenceLength }),
        ...(data.advanceMode !== undefined && { advanceMode: data.advanceMode }),
        ...(data.beatsPerChord !== undefined && { beatsPerChord: data.beatsPerChord }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.degreesDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'degree_changes',
        payload: { path: ['degreesDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    scaleId: string
    selectedDegrees: number[]
    sequenceLength: number
    advanceMode: string
    beatsPerChord: number
    createdAt: Date
  }): DegreesDrill {
    return {
      id: row.id,
      name: row.name,
      scaleId: row.scaleId,
      selectedDegrees: row.selectedDegrees,
      sequenceLength: row.sequenceLength,
      advanceMode: row.advanceMode as AdvanceMode,
      beatsPerChord: row.beatsPerChord,
      createdAt: row.createdAt,
    }
  }
}
