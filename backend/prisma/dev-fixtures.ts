// ─── Dev Fixtures (ADR-0065) ────────────────────────────────────────────────
//
// Bulk, dev-only volume for validating features that need many rows to be
// meaningful (pagination, bulk listing, calendar rendering) — distinct from
// Initial Content (seed.ts), which stays modest and runs against both
// Development and Real Use. This script is NOT wired into `prisma db seed`
// (see prisma.config.ts / package.json's `prisma.seed`), so it structurally
// cannot run via `docker-compose.prod.yml`'s maintenance `seed` profile —
// invoke it explicitly instead: `npm run seed:dev-fixtures`.
//
// Depends on Initial Content already having been seeded (needs the "Un
// ejercicio de cada" template and its pinned exercises to exist) — run
// `npx prisma db seed` first if this is a fresh database.
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { STRUMMING_COMBOS, buildStrummingPatterns } from './strumming-pattern-generator.js'

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

// The full combinatorial set (50 per time-signature/subdivision combo — 400
// total). Per-item by name, same as Initial Content's own sample — the first
// pattern per combo is generated identically by both, so re-running this
// after `prisma db seed` only fills in the remaining 49 per combo rather
// than duplicating the one Initial Content already created.
async function seedBulkStrummingPatterns(): Promise<void> {
  const existingNames = new Set(
    (await prisma.strummingPattern.findMany({ select: { name: true } })).map((p) => p.name),
  )

  let total = 0
  for (const [ts, sub] of STRUMMING_COMBOS) {
    const patterns = buildStrummingPatterns(ts, sub, 50).filter((p) => !existingNames.has(p.name))
    if (patterns.length === 0) continue
    await prisma.strummingPattern.createMany({
      data: patterns.map((p) => ({ ...p, source: 'seed' })),
    })
    total += patterns.length
    console.log(`  ✓ ${patterns.length} patterns — ${ts} ${sub}`)
  }
  console.log(
    total > 0
      ? `✓ ${total} strumming patterns created`
      : '✓ Bulk strumming patterns already present',
  )
}

// One scheduled Practice per day of the current month, built from the "Un
// ejercicio de cada" template (Initial Content) — fills the calendar so
// calendar rendering/bulk-listing has something real to show. Skips days
// that already have a Practice for this template (re-running this script
// doesn't pile up duplicates for the same month).
async function seedCalendarPractices(): Promise<void> {
  const template = await prisma.practiceTemplate.findFirst({
    where: { name: 'Un ejercicio de cada' },
    include: {
      blocks: {
        where: { mode: 'pinned' },
        orderBy: { order: 'asc' },
      },
    },
  })
  if (!template || template.blocks.length === 0) {
    console.log(
      '⚠ "Un ejercicio de cada" template not found (or has no pinned blocks) — run `npx prisma db seed` first, skipping calendar practices',
    )
    return
  }

  const blockSnapshots: Array<Record<string, unknown>> = []
  for (const block of template.blocks) {
    if (!block.exerciseId) continue
    const ex = await prisma.exercise.findUnique({
      where: { id: block.exerciseId },
      include: { categories: { include: { category: true } } },
    })
    if (!ex) continue
    let snapshotPayload = ex.payload as Record<string, unknown> | null
    if (
      ex.type === 'fretboard_notes' &&
      snapshotPayload &&
      typeof snapshotPayload['fretboardDrillId'] === 'string'
    ) {
      const drill = await prisma.fretboardDrill.findUnique({
        where: { id: snapshotPayload['fretboardDrillId'] as string },
      })
      if (drill) {
        snapshotPayload = {
          version: 1,
          fretFrom: drill.fretFrom,
          fretTo: drill.fretTo,
          strings: drill.strings,
          allowedNotes: drill.allowedNotes,
          noteCount: drill.noteCount ?? null,
          timer: drill.timer,
          answerMode: drill.answerMode,
          onWrongAnswer: drill.onWrongAnswer,
        }
      }
    }
    blockSnapshots.push({
      exerciseId: ex.id,
      order: block.order,
      snapshotExerciseName: ex.name,
      snapshotDifficulty: ex.difficulty,
      snapshotBpm: ex.bpm,
      snapshotCategoryName: ex.categories[0]?.category.name ?? null,
      snapshotSuccessCriteria: ex.successCriteria ?? undefined,
      snapshotExerciseType: ex.type,
      snapshotPayload: snapshotPayload ?? undefined,
      durationSeconds: block.durationSeconds ?? 0,
    })
  }

  const today = new Date()
  const y = today.getFullYear()
  const mo = today.getMonth()
  const daysInMonth = new Date(y, mo + 1, 0).getDate()

  const existingDates = new Set(
    (
      await prisma.practice.findMany({
        where: {
          templateId: template.id,
          scheduledDate: {
            gte: new Date(Date.UTC(y, mo, 1)),
            lt: new Date(Date.UTC(y, mo + 1, 1)),
          },
        },
        select: { scheduledDate: true },
      })
    ).map((p) => p.scheduledDate?.toISOString().slice(0, 10)),
  )

  let dailyCount = 0
  for (let day = 1; day <= daysInMonth; day++) {
    const scheduledDate = new Date(Date.UTC(y, mo, day))
    if (existingDates.has(scheduledDate.toISOString().slice(0, 10))) continue
    await prisma.practice.create({
      data: {
        templateId: template.id,
        state: 'pending',
        type: 'normal',
        totalDurationMinutes: template.totalDurationMinutes,
        snapshotTemplateName: template.name,
        scheduledDate,
        plannedExercises: {
          create: blockSnapshots.map((b) => ({
            exerciseId: b['exerciseId'] as string,
            variationId: null,
            state: 'pending',
            inclusionReasonKey: 'pinned',
            order: b['order'] as number,
            plannedDurationSeconds: b['durationSeconds'] as number,
            snapshotExerciseName: b['snapshotExerciseName'] as string,
            snapshotDifficulty: b['snapshotDifficulty'] as number,
            snapshotBpm: b['snapshotBpm'] as number | null,
            snapshotCategoryName: b['snapshotCategoryName'] as string | null,
            snapshotSuccessCriteria: b['snapshotSuccessCriteria'] as object | undefined,
            snapshotVariationName: null,
            snapshotVariationBpm: null,
            snapshotVariationDifficulty: null,
            snapshotExerciseType: b['snapshotExerciseType'] as string,
            snapshotPayload: b['snapshotPayload'] as object | undefined,
          })),
        },
      },
    })
    dailyCount++
  }
  console.log(
    dailyCount > 0
      ? `✓ ${dailyCount} daily practices created for the current month (Un ejercicio de cada)`
      : '✓ Calendar practices already present for the current month',
  )
}

async function main() {
  await seedBulkStrummingPatterns()
  await seedCalendarPractices()
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
