import type { Prisma, PrismaClient } from '@prisma/client'
import type { ExerciseAnswer, NewExerciseAnswer } from '../../domain/model/exercise-answer.js'
import type {
  AnswerQuery,
  ExerciseAnswerRepository,
} from '../../domain/ports/exercise-answer.repository.js'

function toAnswer({
  plannedExercise,
  ...row
}: Prisma.ExerciseAnswerGetPayload<{ include: { plannedExercise: true } }>): ExerciseAnswer {
  const { practiceId, exerciseId, variationId } = plannedExercise
  return { ...row, practiceId, exerciseId, variationId } as unknown as ExerciseAnswer
}

export class DatabaseExerciseAnswerAdapter implements ExerciseAnswerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async add(plannedExerciseId: string, answers: NewExerciseAnswer[]): Promise<void> {
    await this.prisma.exerciseAnswer.createMany({
      data: answers.map(({ positions, ...answer }) => ({
        ...answer,
        positions: positions ? (positions as unknown as Prisma.InputJsonValue) : undefined,
        plannedExerciseId,
      })),
      skipDuplicates: true,
    })
  }

  async findAll(query: Omit<AnswerQuery, 'page' | 'pageSize'>): Promise<ExerciseAnswer[]> {
    const rows = await this.prisma.exerciseAnswer.findMany({
      where: this.where(query),
      include: { plannedExercise: true },
      orderBy: { answeredAt: 'asc' },
    })
    return rows.map(toAnswer)
  }

  async find(query: AnswerQuery): Promise<{ total: number; items: ExerciseAnswer[] }> {
    const where = this.where(query)
    const [total, rows] = await Promise.all([
      this.prisma.exerciseAnswer.count({ where }),
      this.prisma.exerciseAnswer.findMany({
        where,
        include: { plannedExercise: true },
        orderBy: [{ answeredAt: 'asc' }, { questionNumber: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ])
    return { total, items: rows.map(toAnswer) }
  }

  private where(query: Omit<AnswerQuery, 'page' | 'pageSize'>) {
    return {
      answeredAt: { gte: query.from, lt: query.to },
      plannedExercise: { practiceId: query.practiceId, exerciseId: query.exerciseId },
    }
  }
}
