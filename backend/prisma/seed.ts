import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const catalogValues = [
  // RepertoireStatus
  { catalog: 'repertoire_status', key: 'reading',        i18nKey: 'catalog.repertoire_status.reading',        sortOrder: 1 },
  { catalog: 'repertoire_status', key: 'memorization',   i18nKey: 'catalog.repertoire_status.memorization',   sortOrder: 2 },
  { catalog: 'repertoire_status', key: 'cleaning',       i18nKey: 'catalog.repertoire_status.cleaning',       sortOrder: 3 },
  { catalog: 'repertoire_status', key: 'tempo',          i18nKey: 'catalog.repertoire_status.tempo',          sortOrder: 4 },
  { catalog: 'repertoire_status', key: 'interpretation', i18nKey: 'catalog.repertoire_status.interpretation', sortOrder: 5 },
  { catalog: 'repertoire_status', key: 'maintenance',    i18nKey: 'catalog.repertoire_status.maintenance',    sortOrder: 6 },

  // InclusionReason
  { catalog: 'inclusion_reason', key: 'low_recent_practice',   i18nKey: 'catalog.inclusion_reason.low_recent_practice',   sortOrder: 1 },
  { catalog: 'inclusion_reason', key: 'low_performance',       i18nKey: 'catalog.inclusion_reason.low_performance',       sortOrder: 2 },
  { catalog: 'inclusion_reason', key: 'unmet_criterion',       i18nKey: 'catalog.inclusion_reason.unmet_criterion',       sortOrder: 3 },
  { catalog: 'inclusion_reason', key: 'appropriate_difficulty',i18nKey: 'catalog.inclusion_reason.appropriate_difficulty',sortOrder: 4 },
  { catalog: 'inclusion_reason', key: 'maintenance',           i18nKey: 'catalog.inclusion_reason.maintenance',           sortOrder: 5 },
  { catalog: 'inclusion_reason', key: 'variety',               i18nKey: 'catalog.inclusion_reason.variety',               sortOrder: 6 },
  { catalog: 'inclusion_reason', key: 'high_manual_priority',  i18nKey: 'catalog.inclusion_reason.high_manual_priority',  sortOrder: 7 },
]

async function main() {
  await prisma.catalogValue.createMany({
    data: catalogValues,
    skipDuplicates: true,
  })
  console.log(`Seeded ${catalogValues.length} catalog values`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
