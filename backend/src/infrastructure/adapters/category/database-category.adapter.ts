import type { PrismaClient } from '@prisma/client'
import type {
  CategoryRepository,
  CreateCategoryData,
  UpdateCategoryData,
} from '../../../domain/ports/category.repository.js'
import type { Category } from '../../../domain/model/category.entity.js'

export class DatabaseCategoryAdapter implements CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Category | null> {
    const row = await this.prisma.category.findUnique({ where: { id } })
    return row ? this.toEntity(row) : null
  }

  async findAll(includeArchived = false): Promise<ReadonlyArray<Category>> {
    const rows = await this.prisma.category.findMany({
      where: includeArchived ? undefined : { archived: false },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            exercises: { where: { exercise: { archived: false } } },
          },
        },
      },
    })
    return rows.map((r) => this.toEntity(r, r._count.exercises))
  }

  async create(data: CreateCategoryData): Promise<Category> {
    const row = await this.prisma.category.create({ data })
    return this.toEntity(row)
  }

  async update(id: string, data: UpdateCategoryData): Promise<Category> {
    const row = await this.prisma.category.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.type !== undefined && { type: data.type }),
        ...(data.parentId !== undefined && { parentId: data.parentId }),
      },
    })
    return this.toEntity(row)
  }

  async archive(id: string): Promise<Category> {
    const row = await this.prisma.category.update({
      where: { id },
      data: { archived: true },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.category.delete({ where: { id } })
  }

  async hasTaggedExercises(id: string): Promise<boolean> {
    const count = await this.prisma.exerciseCategory.count({ where: { categoryId: id } })
    return count > 0
  }

  async hasChildCategories(id: string): Promise<boolean> {
    const count = await this.prisma.category.count({ where: { parentId: id } })
    return count > 0
  }

  async hasBlocks(id: string): Promise<boolean> {
    const count = await this.prisma.block.count({ where: { categoryId: id } })
    return count > 0
  }

  private toEntity(
    row: {
      id: string
      name: string
      type: string
      parentId: string | null
      archived: boolean
      createdAt: Date
      updatedAt: Date
    },
    exerciseCount = 0,
  ): Category {
    return {
      id: row.id,
      name: row.name,
      type: row.type as Category['type'],
      parentId: row.parentId,
      archived: row.archived,
      exerciseCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
