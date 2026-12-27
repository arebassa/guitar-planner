import type { Prisma, PrismaClient } from '@prisma/client'
import type { ExerciseAnswer, NewExerciseAnswer } from '../../domain/model/exercise-answer.js'
import type {
  AnswerQuery,
  ExerciseAnswerRepository,
} from '../../domain/ports/exercise-answer.repository.js'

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

  async find(query: AnswerQuery): Promise<{ total: number; items: ExerciseAnswer[] }> {
    const where = {
      answeredAt: { gte: query.from, lt: query.to },
      plannedExercise: { practiceId: query.practiceId, exerciseId: query.exerciseId },
    }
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
    const items = rows.map(({ plannedExercise, ...row }) => ({
      ...row,
      practiceId: plannedExercise.practiceId,
      exerciseId: plannedExercise.exerciseId,
      variationId: plannedExercise.variationId,
    }))
    return { total, items: items as ExerciseAnswer[] }
  }
}
