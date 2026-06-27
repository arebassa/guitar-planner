import type { PrismaClient } from '@prisma/client'
import type {
  ChecklistTemplateRepository,
  CreateChecklistTemplateData,
  UpdateChecklistTemplateData,
} from '../../../domain/ports/checklist-template.repository.js'
import type { ChecklistTemplate } from '../../../domain/model/checklist-template.entity.js'

export class DatabaseChecklistTemplateAdapter implements ChecklistTemplateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateChecklistTemplateData): Promise<ChecklistTemplate> {
    const row = await this.prisma.checklistTemplate.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        tags: data.tags ?? [],
        items: data.items,
      },
    })
    return this.toEntity(row)
  }

  async findAll(q?: string, tag?: string): Promise<ChecklistTemplate[]> {
    const rows = await this.prisma.checklistTemplate.findMany({
      where: {
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
        ...(tag ? { tags: { has: tag } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<ChecklistTemplate | null> {
    const row = await this.prisma.checklistTemplate.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async getTags(): Promise<string[]> {
    const rows = await this.prisma.checklistTemplate.findMany({
      select: { tags: true },
    })
    const all = rows.flatMap((r) => r.tags)
    return [...new Set(all)].sort()
  }

  async update(id: string, data: UpdateChecklistTemplateData): Promise<ChecklistTemplate> {
    const row = await this.prisma.checklistTemplate.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.tags !== undefined && { tags: data.tags }),
        ...(data.items !== undefined && { items: data.items }),
      },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.checklistTemplate.delete({ where: { id } })
  }

  private toEntity(row: {
    id: string
    name: string
    description: string | null
    tags: string[]
    items: string[]
    createdAt: Date
    updatedAt: Date
  }): ChecklistTemplate {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      tags: row.tags,
      items: row.items,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
