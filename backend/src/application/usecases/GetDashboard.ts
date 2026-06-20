import type {
  DashboardRepository,
  WeeklyPractice,
} from '../../domain/ports/dashboard.repository.js'
import type { TipRepository } from '../../domain/ports/tip.repository.js'
import type { TipSelectorPort } from '../../domain/ports/tip-selector.port.js'
import type { Practice } from '../../domain/model/practice.entity.js'
import type { Tip } from '../../domain/model/tip.entity.js'

export interface WeeklyStats {
  completed: number
  partial: number
  partialWeight: number
  goal: number
}

export interface DashboardData {
  weeklyGoal: WeeklyStats
  activePractice: Practice | null
  pendingCount: number
  tip: Tip | null
}

export function computeWeeklyStats(practices: WeeklyPractice[], goal: number): WeeklyStats {
  let completed = 0
  let partial = 0
  let partialWeight = 0

  for (const p of practices) {
    if (p.state === 'completed') {
      completed++
    } else if (p.state === 'partially_completed') {
      partial++
      const total = p.plannedExercises.length
      if (total > 0) {
        const performed = p.plannedExercises.filter((pe) => pe.state === 'performed').length
        partialWeight += performed / total
      }
    }
  }

  return { completed, partial, partialWeight, goal }
}

export class GetDashboard {
  constructor(
    private readonly repo: DashboardRepository,
    private readonly tipRepo: TipRepository,
    private readonly tipSelector: TipSelectorPort,
  ) {}

  async execute(): Promise<DashboardData> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    weekStart.setHours(0, 0, 0, 0)

    const [weeklyPractices, activePractice, pendingCount, weeklyGoal, activeTips] =
      await Promise.all([
        this.repo.getWeeklyPractices(weekStart),
        this.repo.findActivePractice(),
        this.repo.getPendingCount(),
        this.repo.getWeeklyGoal(),
        this.tipRepo.findActive(),
      ])

    const tip = this.tipSelector.select(activeTips)
    const savedTip = tip ? await this.tipRepo.recordShown(tip.id) : null

    return {
      weeklyGoal: computeWeeklyStats(weeklyPractices, weeklyGoal),
      activePractice,
      pendingCount,
      tip: savedTip,
    }
  }
}
