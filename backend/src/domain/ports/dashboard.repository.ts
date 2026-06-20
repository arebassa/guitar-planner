import type { Practice } from '../model/practice.entity.js'

export interface WeeklyPractice {
  readonly state: string
  readonly plannedExercises: { readonly state: string }[]
}

export interface DashboardRepository {
  getWeeklyPractices(from: Date): Promise<WeeklyPractice[]>
  findActivePractice(): Promise<Practice | null>
  getPendingCount(): Promise<number>
  getWeeklyGoal(): Promise<number>
}
