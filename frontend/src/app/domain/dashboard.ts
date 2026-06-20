import type { Practice } from './practice'
import type { Tip } from './tip'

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
