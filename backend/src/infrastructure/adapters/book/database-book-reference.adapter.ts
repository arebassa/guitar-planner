import type { PrismaClient } from '@prisma/client'
import type {
  BookReferenceRepository,
  CreateBookReferenceData,
  UpdateBookReferenceData,
  ExerciseReferenceRow,
} from '../../../domain/ports/book-reference.repository.port.js'
import type { BookReference } from '../../../domain/model/book-reference.entity.js'

export class DatabaseBookReferenceAdapter implements BookReferenceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateBookReferenceData): Promise<BookReference> {
    const row = await this.prisma.bookReference.create({
      data: {
        exerciseId: data.exerciseId,
        bookId: data.bookId,
        pages: data.pages ?? null,
        notes: data.notes ?? null,
      },
      include: { book: true },
    })
    return this.toEntity(row)
  }

  async findByExercise(exerciseId: string): Promise<BookReference[]> {
    const rows = await this.prisma.bookReference.findMany({
      where: { exerciseId },
      include: { book: true },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => this.toEntity(r))
  }

  async findByBook(bookId: string): Promise<ExerciseReferenceRow[]> {
    const rows = await this.prisma.bookReference.findMany({
      where: { bookId },
      include: { exercise: true },
      orderBy: { exercise: { name: 'asc' } },
    })
    return rows.map((r) => ({
      exerciseId: r.exerciseId,
      exerciseName: r.exercise.name,
      pages: r.pages,
    }))
  }

  async findById(id: string): Promise<BookReference | null> {
    const row = await this.prisma.bookReference.findUnique({
      where: { id },
      include: { book: true },
    })
    return row ? this.toEntity(row) : null
  }

  async update(id: string, data: UpdateBookReferenceData): Promise<BookReference> {
    const row = await this.prisma.bookReference.update({
      where: { id },
      data: {
        ...(data.pages !== undefined && { pages: data.pages }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
      include: { book: true },
    })
    return this.toEntity(row)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.bookReference.delete({ where: { id } })
  }

  private toEntity(row: {
    id: string
    exerciseId: string
    bookId: string
    pages: string | null
    notes: string | null
    createdAt: Date
    updatedAt: Date
    book: { title: string }
  }): BookReference {
    return {
      id: row.id,
      exerciseId: row.exerciseId,
      bookId: row.bookId,
      bookTitle: row.book.title,
      pages: row.pages,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
