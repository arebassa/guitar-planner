import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const catalogValues = [
  // RepertoireStatus
  {
    catalog: 'repertoire_status',
    key: 'reading',
    i18nKey: 'catalog.repertoire_status.reading',
    sortOrder: 1,
  },
  {
    catalog: 'repertoire_status',
    key: 'memorization',
    i18nKey: 'catalog.repertoire_status.memorization',
    sortOrder: 2,
  },
  {
    catalog: 'repertoire_status',
    key: 'cleaning',
    i18nKey: 'catalog.repertoire_status.cleaning',
    sortOrder: 3,
  },
  {
    catalog: 'repertoire_status',
    key: 'tempo',
    i18nKey: 'catalog.repertoire_status.tempo',
    sortOrder: 4,
  },
  {
    catalog: 'repertoire_status',
    key: 'interpretation',
    i18nKey: 'catalog.repertoire_status.interpretation',
    sortOrder: 5,
  },
  {
    catalog: 'repertoire_status',
    key: 'maintenance',
    i18nKey: 'catalog.repertoire_status.maintenance',
    sortOrder: 6,
  },

  // InclusionReason
  {
    catalog: 'inclusion_reason',
    key: 'low_recent_practice',
    i18nKey: 'catalog.inclusion_reason.low_recent_practice',
    sortOrder: 1,
  },
  {
    catalog: 'inclusion_reason',
    key: 'low_performance',
    i18nKey: 'catalog.inclusion_reason.low_performance',
    sortOrder: 2,
  },
  {
    catalog: 'inclusion_reason',
    key: 'unmet_criterion',
    i18nKey: 'catalog.inclusion_reason.unmet_criterion',
    sortOrder: 3,
  },
  {
    catalog: 'inclusion_reason',
    key: 'appropriate_difficulty',
    i18nKey: 'catalog.inclusion_reason.appropriate_difficulty',
    sortOrder: 4,
  },
  {
    catalog: 'inclusion_reason',
    key: 'maintenance',
    i18nKey: 'catalog.inclusion_reason.maintenance',
    sortOrder: 5,
  },
  {
    catalog: 'inclusion_reason',
    key: 'variety',
    i18nKey: 'catalog.inclusion_reason.variety',
    sortOrder: 6,
  },
  {
    catalog: 'inclusion_reason',
    key: 'high_manual_priority',
    i18nKey: 'catalog.inclusion_reason.high_manual_priority',
    sortOrder: 7,
  },
]

async function main() {
  await prisma.catalogValue.createMany({ data: catalogValues, skipDuplicates: true })
  console.log(`Seeded ${catalogValues.length} catalog values`)

  // Demo data for prototyping — delete when no longer needed
  const existing = await prisma.category.findFirst({ where: { name: 'Técnica' } })
  if (!existing) {
    const cat = await prisma.category.create({ data: { name: 'Técnica', type: 'exercise' } })

    const exercises = [
      { name: 'Escala mayor (Do)', difficulty: 2, bpm: 80 },
      { name: 'Arpegios AM7', difficulty: 3, bpm: 60 },
      { name: 'Cejilla F mayor', difficulty: 4, bpm: null },
      { name: 'Ligados descendentes', difficulty: 3, bpm: 100 },
      { name: 'Trémolo ppp', difficulty: 5, bpm: 72 },
    ]
    for (const ex of exercises) {
      await prisma.exercise.create({
        data: { ...ex, categories: { create: { categoryId: cat.id } } },
      })
    }

    await prisma.practiceTemplate.create({
      data: {
        name: 'Rutina demo',
        totalDurationMinutes: 45,
        blocks: {
          create: [
            {
              categoryId: cat.id,
              durationPercent: 100,
              minExercises: 3,
              maxExercises: 5,
              order: 1,
            },
          ],
        },
      },
    })
    console.log('Seeded demo category, 5 exercises, and 1 template')
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
