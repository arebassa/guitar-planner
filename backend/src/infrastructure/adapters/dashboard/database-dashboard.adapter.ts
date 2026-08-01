import type { PrismaClient } from '@prisma/client'
import type {
  DashboardRepository,
  WeeklyPractice,
} from '../../../domain/ports/dashboard.repository.js'
import type { Practice } from '../../../domain/model/practice.entity.js'
import { DatabasePracticeAdapter } from '../practice/database-practice.adapter.js'

const DEFAULT_WEEKLY_GOAL = 3

export class DatabaseDashboardAdapter implements DashboardRepository {
  private readonly practiceAdapter: DatabasePracticeAdapter

  constructor(private readonly prisma: PrismaClient) {
    this.practiceAdapter = new DatabasePracticeAdapter(prisma)
  }

  async getWeeklyPractices(from: Date): Promise<WeeklyPractice[]> {
    const rows = await this.prisma.practice.findMany({
      where: {
        state: { in: ['completed', 'partially_completed'] },
        completedAt: { gte: from },
      },
      select: {
        state: true,
        plannedExercises: { select: { state: true } },
      },
    })
    return rows
  }

  async findActivePractice(): Promise<Practice | null> {
    const row = await this.prisma.practice.findFirst({
      where: { state: { in: ['in_progress', 'paused'] } },
      include: {
        plannedExercises: {
          orderBy: { order: 'asc' },
          include: {
            execution: true,
            exercise: { select: { instructions: true, instructionsGateRecommended: true } },
          },
        },
        timeEvents: true,
      },
    })
    if (!row) return null
    return this.practiceAdapter['toEntityWithDurations'](row)
  }

  async getPendingCount(): Promise<number> {
    return this.prisma.practice.count({ where: { state: 'pending' } })
  }

  async getWeeklyGoal(): Promise<number> {
    const settings = await this.prisma.userSettings.findFirst()
    return settings?.weeklyGoalCount ?? DEFAULT_WEEKLY_GOAL
  }
}
