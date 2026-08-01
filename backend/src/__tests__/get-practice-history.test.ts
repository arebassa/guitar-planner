import { describe, it, expect } from 'vitest'
import type { PracticeRepository } from '../domain/ports/practice.repository.js'
import type { PracticeWithDurations } from '../domain/model/practice.entity.js'
import { GetPracticeHistory } from '../application/usecases/GetPracticeHistory.js'

function makeHistoryItem(state: string, completedAt: Date): PracticeWithDurations {
  return {
    id: Math.random().toString(36).slice(2),
    templateId: null,
    state,
    type: 'normal',
    totalDurationMinutes: 60,
    overallRating: null,
    notes: null,
    regeneratedFromId: null,
    scheduledDate: null,
    label: null,
    snapshotTemplateName: null,
    preStartCountdownSeconds: 0,
    plannedExercises: [],
    startedAt: new Date(completedAt.getTime() - 3600_000),
    completedAt,
    createdAt: completedAt,
    updatedAt: completedAt,
    totalSessionDuration: 3600,
    plannedRestTime: 120,
    manualPauseTime: 0,
    effectivePracticeDuration: 3480,
  }
}

const mockRepo: Pick<PracticeRepository, 'findHistory'> = {
  async findHistory(page, pageSize) {
    const all: PracticeWithDurations[] = [
      makeHistoryItem('completed', new Date('2025-01-03')),
      makeHistoryItem('partially_completed', new Date('2025-01-02')),
      makeHistoryItem('completed', new Date('2025-01-01')),
    ]
    const start = (page - 1) * pageSize
    return {
      items: all.slice(start, start + pageSize),
      total: all.length,
      page,
      pageSize,
    }
  },
}

describe('GetPracticeHistory', () => {
  it('returns completed and partially_completed practices', async () => {
    const uc = new GetPracticeHistory(mockRepo as PracticeRepository)
    const result = await uc.execute(1, 20)
    expect(result.items).toHaveLength(3)
    expect(result.items.map((p) => p.state)).toEqual([
      'completed',
      'partially_completed',
      'completed',
    ])
  })

  it('returns pagination metadata', async () => {
    const uc = new GetPracticeHistory(mockRepo as PracticeRepository)
    const result = await uc.execute(1, 2)
    expect(result.page).toBe(1)
    expect(result.pageSize).toBe(2)
    expect(result.total).toBe(3)
    expect(result.items).toHaveLength(2)
  })

  it('page 2 returns remaining items', async () => {
    const uc = new GetPracticeHistory(mockRepo as PracticeRepository)
    const result = await uc.execute(2, 2)
    expect(result.items).toHaveLength(1)
  })
})
