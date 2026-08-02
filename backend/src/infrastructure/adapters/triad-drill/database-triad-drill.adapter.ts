import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  TriadDrillRepository,
  CreateTriadDrillData,
  UpdateTriadDrillData,
} from '../../../domain/ports/triad-drill.repository.js'
import type { TriadInversion, TriadStringSet } from '../../../domain/model/triad-shape.entity.js'
import type {
  TriadDrill,
  TriadDrillAdvanceMode,
  TriadDrillInversionMode,
} from '../../../domain/model/triad-drill.entity.js'

export class DatabaseTriadDrillAdapter implements TriadDrillRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateTriadDrillData): Promise<TriadDrill> {
    const row = await this.prisma.triadDrill.create({
      data: {
        name: data.name,
        scaleId: data.scaleId,
        selectedDegrees: data.selectedDegrees,
        stringSets: data.stringSets as unknown as Prisma.InputJsonValue,
        inversionMode: data.inversionMode,
        inversion: data.inversion,
        fretFrom: data.fretFrom,
        fretTo: data.fretTo,
        sequenceLength: data.sequenceLength,
        advanceMode: data.advanceMode,
        beatsPerChord: data.beatsPerChord,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string): Promise<TriadDrill[]> {
    const rows = await this.prisma.triadDrill.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<TriadDrill | null> {
    const row = await this.prisma.triadDrill.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateTriadDrillData): Promise<TriadDrill> {
    const row = await this.prisma.triadDrill.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.scaleId !== undefined && { scaleId: data.scaleId }),
        ...(data.selectedDegrees !== undefined && { selectedDegrees: data.selectedDegrees }),
        ...(data.stringSets !== undefined && {
          stringSets: data.stringSets as unknown as Prisma.InputJsonValue,
        }),
        ...(data.inversionMode !== undefined && { inversionMode: data.inversionMode }),
        ...(data.inversion !== undefined && { inversion: data.inversion }),
        ...(data.fretFrom !== undefined && { fretFrom: data.fretFrom }),
        ...(data.fretTo !== undefined && { fretTo: data.fretTo }),
        ...(data.sequenceLength !== undefined && { sequenceLength: data.sequenceLength }),
        ...(data.advanceMode !== undefined && { advanceMode: data.advanceMode }),
        ...(data.beatsPerChord !== undefined && { beatsPerChord: data.beatsPerChord }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.triadDrill.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.exercise.count({
      where: {
        type: 'triad_changes',
        payload: { path: ['triadDrillId'], equals: id },
      },
    })
  }

  private toEntity(row: {
    id: string
    name: string
    scaleId: string
    selectedDegrees: number[]
    stringSets: unknown
    inversionMode: string
    inversion: string | null
    fretFrom: number
    fretTo: number
    sequenceLength: number
    advanceMode: string
    beatsPerChord: number
    source: string
    createdAt: Date
  }): TriadDrill {
    return {
      id: row.id,
      name: row.name,
      scaleId: row.scaleId,
      selectedDegrees: row.selectedDegrees,
      stringSets: row.stringSets as TriadStringSet[],
      inversionMode: row.inversionMode as TriadDrillInversionMode,
      inversion: row.inversion as TriadInversion | null,
      fretFrom: row.fretFrom,
      fretTo: row.fretTo,
      sequenceLength: row.sequenceLength,
      advanceMode: row.advanceMode as TriadDrillAdvanceMode,
      beatsPerChord: row.beatsPerChord,
      source: row.source as 'seed' | 'user',
      createdAt: row.createdAt,
    }
  }
}
