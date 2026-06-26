import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  BookRepository,
  CreateBookData,
  UpdateBookData,
} from '../../../domain/ports/book.repository.port.js'
import type { Book } from '../../../domain/model/book.entity.js'

type BookRow = {
  id: string
  title: string
  author: string | null
  publisher: string | null
  year: number | null
  edition: string | null
  isbn: string | null
  url: string | null
  notes: string | null
  coverImagePath: string | null
  categories: { categoryId: string }[]
  createdAt: Date
  updatedAt: Date
}

export class DatabaseBookAdapter implements BookRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateBookData): Promise<Book> {
    const row = await this.prisma.book.create({
      data: {
        id: randomUUID(),
        title: data.title,
        author: data.author ?? null,
        publisher: data.publisher ?? null,
        year: data.year ?? null,
        edition: data.edition ?? null,
        isbn: data.isbn ?? null,
        url: data.url ?? null,
        notes: data.notes ?? null,
        categories: {
          create: (data.categoryIds ?? []).map((cid) => ({ categoryId: cid })),
        },
      },
      include: { categories: true },
    })
    return this.toEntity(row)
  }

  async findAll(query?: string, categoryIds?: string[]): Promise<Book[]> {
    const rows = await this.prisma.book.findMany({
      where: {
        ...(query ? { title: { contains: query, mode: 'insensitive' as const } } : {}),
        ...(categoryIds?.length
          ? { categories: { some: { categoryId: { in: categoryIds } } } }
          : {}),
      },
      include: { categories: true },
      orderBy: { title: 'asc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findById(id: string): Promise<Book | null> {
    const row = await this.prisma.book.findUnique({
      where: { id },
      include: { categories: true },
    })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateBookData): Promise<Book> {
    const row = await this.prisma.book.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.author !== undefined && { author: data.author }),
        ...(data.publisher !== undefined && { publisher: data.publisher }),
        ...(data.year !== undefined && { year: data.year }),
        ...(data.edition !== undefined && { edition: data.edition }),
        ...(data.isbn !== undefined && { isbn: data.isbn }),
        ...(data.url !== undefined && { url: data.url }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.coverImagePath !== undefined && { coverImagePath: data.coverImagePath }),
        ...(data.categoryIds !== undefined && {
          categories: {
            deleteMany: {},
            create: data.categoryIds.map((cid) => ({ categoryId: cid })),
          },
        }),
      },
      include: { categories: true },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.book.delete({ where: { id } })
  }

  async countReferencingExercises(id: string): Promise<number> {
    return this.prisma.bookReference.count({ where: { bookId: id } })
  }

  private toEntity(row: BookRow): Book {
    return {
      id: row.id,
      title: row.title,
      author: row.author,
      publisher: row.publisher,
      year: row.year,
      edition: row.edition,
      isbn: row.isbn,
      url: row.url,
      notes: row.notes,
      coverImagePath: row.coverImagePath,
      categoryIds: row.categories.map((c) => c.categoryId),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
