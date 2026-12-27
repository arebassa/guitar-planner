import { describe, it, expect, vi } from 'vitest'
import { DeleteTemplate } from '../application/usecases/DeleteTemplate.js'
import type { TemplateRepository } from '../domain/ports/template.repository.js'
import type { PracticeTemplate } from '../domain/model/template.entity.js'

const baseTemplate: PracticeTemplate = {
  id: 'tmpl-1',
  source: 'user',
  name: 'Rutina básica',
  description: null,
  totalDurationMinutes: 60,
  restBetweenExercises: true,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  longRestDurationSeconds: null,
  preStartCountdownSeconds: 0,
  archived: false,
  blocks: [],
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeRepo(overrides: Partial<TemplateRepository> = {}): TemplateRepository {
  return {
    findById: vi.fn().mockResolvedValue(baseTemplate),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
    hasAnyPractice: vi.fn().mockResolvedValue(false),
    isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false),
    countEligibleExercises: vi.fn().mockResolvedValue(0),
    getPinnedExerciseStatus: vi.fn().mockResolvedValue(null),
    ...overrides,
  }
}

describe('DeleteTemplate', () => {
  it('deletes the template when it has no generated practices', async () => {
    const repo = makeRepo()
    await new DeleteTemplate(repo).execute('tmpl-1')
    expect(repo.delete).toHaveBeenCalledWith('tmpl-1')
  })

  it('throws 404 when template not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    await expect(new DeleteTemplate(repo).execute('missing')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('throws 409 when the template has generated practices', async () => {
    const repo = makeRepo({ hasAnyPractice: vi.fn().mockResolvedValue(true) })
    await expect(new DeleteTemplate(repo).execute('tmpl-1')).rejects.toMatchObject({
      status: 409,
    })
    expect(repo.delete).not.toHaveBeenCalled()
  })
})
