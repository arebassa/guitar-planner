import { describe, it, expect } from 'vitest'
import { computeWeeklyStats } from '../application/usecases/GetDashboard.js'

const base = {
  id: '',
  templateId: null,
  type: 'normal',
  totalDurationMinutes: 60,
  overallRating: null,
  notes: null,
  regeneratedFromId: null,
  startedAt: null,
  completedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('computeWeeklyStats', () => {
  it('counts completed practices', () => {
    const practices = [
      { ...base, state: 'completed', plannedExercises: [] },
      { ...base, state: 'completed', plannedExercises: [] },
    ]
    const result = computeWeeklyStats(practices, 5)
    expect(result.completed).toBe(2)
    expect(result.partial).toBe(0)
    expect(result.partialWeight).toBe(0)
  })

  it('counts partial practices proportionally', () => {
    const practices = [
      {
        ...base,
        state: 'partially_completed',
        plannedExercises: [
          { state: 'performed' },
          { state: 'performed' },
          { state: 'not_performed' },
          { state: 'not_performed' },
        ],
      },
    ]
    const result = computeWeeklyStats(practices, 5)
    expect(result.partial).toBe(1)
    expect(result.partialWeight).toBeCloseTo(0.5)
  })

  it('partial with 0 planned exercises counts as 0 weight', () => {
    const practices = [{ ...base, state: 'partially_completed', plannedExercises: [] }]
    const result = computeWeeklyStats(practices, 5)
    expect(result.partialWeight).toBe(0)
  })

  it('passes through goal', () => {
    const result = computeWeeklyStats([], 7)
    expect(result.goal).toBe(7)
  })

  it('ignores pending, in_progress, paused practices', () => {
    const practices = [
      { ...base, state: 'pending', plannedExercises: [] },
      { ...base, state: 'in_progress', plannedExercises: [] },
      { ...base, state: 'paused', plannedExercises: [] },
    ]
    const result = computeWeeklyStats(practices, 5)
    expect(result.completed).toBe(0)
    expect(result.partial).toBe(0)
  })
})
