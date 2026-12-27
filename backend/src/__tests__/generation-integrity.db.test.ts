import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { DatabasePracticeAdapter } from '../infrastructure/adapters/practice/database-practice.adapter.js'
import { DatabaseTemplateAdapter } from '../infrastructure/adapters/template/database-template.adapter.js'
import { WeightedScoringAdapter } from '../infrastructure/adapters/scoring/weighted-scoring.adapter.js'
import { DEFAULT_SCORING_CONFIG } from '../infrastructure/adapters/scoring/ScoringConfig.js'
import { GeneratePractice } from '../application/usecases/GeneratePractice.js'
import { BulkGeneratePractices } from '../application/usecases/BulkGeneratePractices.js'

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

// Issues #617 and #618
describe('practice generation integrity', () => {
  const practices = new DatabasePracticeAdapter(prisma)
  const generate = new GeneratePractice(
    new DatabaseTemplateAdapter(prisma),
    practices,
    new WeightedScoringAdapter(DEFAULT_SCORING_CONFIG),
  )
  const bulk = new BulkGeneratePractices(generate, practices)
  const ids = { usable: '', empty: '', exercises: [] as string[] }

  async function template(name: string, archived: boolean) {
    const exercise = await prisma.exercise.create({ data: { name, difficulty: 2, archived } })
    ids.exercises.push(exercise.id)
    const created = await prisma.practiceTemplate.create({
      data: {
        name,
        totalDurationMinutes: 1,
        blocks: {
          create: {
            mode: 'pinned',
            exerciseId: exercise.id,
            durationMode: 'fixed',
            durationSeconds: 60,
            minExercises: 1,
            maxExercises: 1,
            order: 1,
          },
        },
      },
    })
    return created.id
  }

  const count = () =>
    prisma.practice.count({ where: { templateId: { in: [ids.usable, ids.empty] } } })

  beforeAll(async () => {
    ids.usable = await template('Integrity usable', false)
    ids.empty = await template('Integrity empty', true)
  })

  afterAll(async () => {
    const templates = { in: [ids.usable, ids.empty] }
    await prisma.practice.deleteMany({ where: { templateId: templates } })
    await prisma.block.deleteMany({ where: { templateId: templates } })
    await prisma.practiceTemplate.deleteMany({ where: { id: templates } })
    await prisma.exercise.deleteMany({ where: { id: { in: ids.exercises } } })
    await prisma.$disconnect()
  })

  it('refuses a session with no exercise', async () => {
    await expect(generate.execute(ids.empty, 2)).rejects.toMatchObject({ status: 422 })
    expect(await count()).toBe(0)
  })

  it('writes nothing when a later slot fails, so a retry does not duplicate', async () => {
    const slots = [
      { date: '2031-01-01', templateId: ids.usable, label: 'first' },
      { date: '2031-01-02', templateId: 'gone' },
    ]

    await expect(bulk.execute(slots)).rejects.toMatchObject({ status: 404 })
    expect(await count()).toBe(0)

    const created = await bulk.execute([slots[0]!, { date: '2031-01-02', templateId: ids.usable }])
    expect(created).toHaveLength(2)
    expect(created[0]).toMatchObject({ label: 'first', scheduledDate: new Date('2031-01-01') })
    expect(await count()).toBe(2)
  })
})
