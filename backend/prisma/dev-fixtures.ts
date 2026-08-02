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
import type {
  TriadInversion,
  TriadQuality,
  TriadStringSet,
} from '../src/domain/model/triad-shape.entity.js'
import type { ChromaticNote } from '../src/domain/model/fretboard-drill.entity.js'

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const ALL_ROOTS: ChromaticNote[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const ALL_QUALITIES: TriadQuality[] = ['major', 'minor', 'diminished', 'augmented']
const ALL_STRING_SETS: TriadStringSet[] = ['6-5-4', '5-4-3', '4-3-2', '3-2-1']
const ALL_INVERSIONS: TriadInversion[] = ['root', 'first', 'second']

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

interface TriadShapeExerciseDef {
  drillName: string
  roots: ChromaticNote[]
  qualities: TriadQuality[]
  stringSets: TriadStringSet[]
  inversions: TriadInversion[]
  fretFrom: number
  fretTo: number
  timer: { mode: 'free' } | { mode: 'countdown'; seconds: number } | { mode: 'metronome' }
  beatsPerShape: number
  difficulty: number
  bpm: number | null
  successCriteria: Record<string, unknown>
}

// 10 varied triad_shapes drills+exercises (issue #508 follow-up) — pure
// fretboard-fluency practice, no scale/Roman-numeral context. Roots/qualities
// deliberately narrow on the early ones (single string set, root position
// only) and widen toward the last ("repaso completo"), so the list reads as
// a rough difficulty progression rather than 10 arbitrary combos.
const TRIAD_SHAPE_EXERCISE_DEFS: TriadShapeExerciseDef[] = [
  {
    drillName: 'Tríadas mayores — cuerdas 4-3-2 (posición raíz)',
    roots: ALL_ROOTS,
    qualities: ['major'],
    stringSets: ['4-3-2'],
    inversions: ['root'],
    fretFrom: 0,
    fretTo: 12,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 2,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas menores — cuerdas 4-3-2 (posición raíz)',
    roots: ALL_ROOTS,
    qualities: ['minor'],
    stringSets: ['4-3-2'],
    inversions: ['root'],
    fretFrom: 0,
    fretTo: 12,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 2,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas mayores — cuerdas 3-2-1, las 3 inversiones',
    roots: ALL_ROOTS,
    qualities: ['major'],
    stringSets: ['3-2-1'],
    inversions: ALL_INVERSIONS,
    fretFrom: 0,
    fretTo: 15,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 10 },
  },
  {
    drillName: 'Tríadas menores — cuerdas 3-2-1, las 3 inversiones',
    roots: ALL_ROOTS,
    qualities: ['minor'],
    stringSets: ['3-2-1'],
    inversions: ALL_INVERSIONS,
    fretFrom: 0,
    fretTo: 15,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 10 },
  },
  {
    drillName: 'Tríadas disminuidas — cuerdas 5-4-3',
    roots: ALL_ROOTS,
    qualities: ['diminished'],
    stringSets: ['5-4-3'],
    inversions: ['root'],
    fretFrom: 0,
    fretTo: 14,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas aumentadas — cuerdas 6-5-4',
    roots: ALL_ROOTS,
    qualities: ['augmented'],
    stringSets: ['6-5-4'],
    inversions: ['root'],
    fretFrom: 0,
    fretTo: 14,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas mayores — las 4 cuerdas, con cuenta atrás',
    roots: ALL_ROOTS,
    qualities: ['major'],
    stringSets: ALL_STRING_SETS,
    inversions: ALL_INVERSIONS,
    fretFrom: 0,
    fretTo: 17,
    timer: { mode: 'countdown', seconds: 8 },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 12 },
  },
  {
    drillName: 'Tríadas menores — las 4 cuerdas, con metrónomo',
    roots: ALL_ROOTS,
    qualities: ['minor'],
    stringSets: ALL_STRING_SETS,
    inversions: ALL_INVERSIONS,
    fretFrom: 0,
    fretTo: 17,
    timer: { mode: 'metronome' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: 80,
    successCriteria: { version: 1, type: 'repetitions', count: 12 },
  },
  {
    drillName: 'Tríadas — todas las calidades, cuerdas 4-3-2 (posición raíz)',
    roots: ALL_ROOTS,
    qualities: ALL_QUALITIES,
    stringSets: ['4-3-2'],
    inversions: ['root'],
    fretFrom: 0,
    fretTo: 14,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 10 },
  },
  {
    drillName: 'Tríadas — repaso completo (todas las cuerdas, calidades e inversiones)',
    roots: ALL_ROOTS,
    qualities: ALL_QUALITIES,
    stringSets: ALL_STRING_SETS,
    inversions: ALL_INVERSIONS,
    fretFrom: 0,
    fretTo: 20,
    timer: { mode: 'free' },
    beatsPerShape: 4,
    difficulty: 5,
    bpm: null,
    successCriteria: { version: 1, type: 'consecutive_repetitions', count: 5 },
  },
]

// Dev-only example content (issue #508/#510 follow-up) — 10 real, playable
// triad_shapes exercises so the type is actually browsable/testable in the
// running dev app, not just present in the codebase. Deliberately NOT part
// of Initial Content (seed.ts): these are throwaway practice material, not
// modest curated content fit to ship into Real Use too (ADR-0065). Per-item
// by exercise name, same idempotency convention as the rest of this file.
async function seedTriadShapeExercises(): Promise<void> {
  const category = await prisma.category.findFirst({ where: { name: 'Arpegios' } })
  if (!category) {
    console.log('⚠ Category "Arpegios" not found — skipping triad_shapes dev fixtures')
    return
  }

  const existingNames = new Set(
    (
      await prisma.exercise.findMany({ where: { type: 'triad_shapes' }, select: { name: true } })
    ).map((e) => e.name),
  )

  let created = 0
  for (const def of TRIAD_SHAPE_EXERCISE_DEFS) {
    if (existingNames.has(def.drillName)) continue

    let drill = await prisma.triadShapeDrill.findFirst({ where: { name: def.drillName } })
    if (!drill) {
      drill = await prisma.triadShapeDrill.create({
        data: {
          name: def.drillName,
          roots: def.roots,
          qualities: def.qualities,
          stringSets: def.stringSets,
          inversions: def.inversions,
          fretFrom: def.fretFrom,
          fretTo: def.fretTo,
          timer: def.timer,
          beatsPerShape: def.beatsPerShape,
          source: 'seed',
        },
      })
    }

    await prisma.exercise.create({
      data: {
        name: def.drillName,
        difficulty: def.difficulty,
        bpm: def.bpm,
        physicalIntensity: 2,
        isWarmup: false,
        successCriteria: def.successCriteria,
        instructions:
          '<p>Identifica la tríada dibujada en el diapasón y tócala antes de pasar a la siguiente. Prioriza la digitación limpia antes que la velocidad.</p>',
        type: 'triad_shapes',
        payload: { version: 1, triadShapeDrillId: drill.id },
        source: 'seed',
        categories: { create: [{ categoryId: category.id }] },
      },
    })
    created++
  }
  console.log(
    created > 0
      ? `✓ ${created} triad_shapes exercise(s) created`
      : '✓ triad_shapes dev fixtures already present',
  )
}

interface TriadChangesExerciseDef {
  drillName: string
  selectedDegrees: number[]
  stringSets: TriadStringSet[]
  inversionMode: 'fixed' | 'all_three' | 'closest'
  inversion: TriadInversion | null
  fretFrom: number
  fretTo: number
  advanceMode: 'bpm' | 'manual'
  beatsPerChord: number
  difficulty: number
  bpm: number | null
  successCriteria: Record<string, unknown>
}

const ALL_DEGREES = [0, 1, 2, 3, 4, 5, 6]

// 10 varied triad_changes drills+exercises (issue #509/#510 follow-up), all
// against C Mayor (the only scale with a full 7-degree major scaleType in
// Initial Content) — exercises the diatonic degree/Roman-numeral context
// triad_shapes deliberately has none of, and covers all 3 inversionModes
// (fixed/all_three/closest) plus both advanceModes (manual/bpm).
const TRIAD_CHANGES_EXERCISE_DEFS: TriadChangesExerciseDef[] = [
  {
    drillName: 'Tríadas diatónicas I-IV-V — cuerdas 4-3-2 (raíz)',
    selectedDegrees: [0, 3, 4],
    stringSets: ['4-3-2'],
    inversionMode: 'fixed',
    inversion: 'root',
    fretFrom: 0,
    fretTo: 12,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 2,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas diatónicas — todos los grados, cuerdas 4-3-2 (raíz)',
    selectedDegrees: ALL_DEGREES,
    stringSets: ['4-3-2'],
    inversionMode: 'fixed',
    inversion: 'root',
    fretFrom: 0,
    fretTo: 14,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 10 },
  },
  {
    drillName: 'Tríadas diatónicas I-IV-V — primera inversión',
    selectedDegrees: [0, 3, 4],
    stringSets: ['4-3-2'],
    inversionMode: 'fixed',
    inversion: 'first',
    fretFrom: 0,
    fretTo: 14,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas diatónicas — todos los grados, las 3 inversiones, cuerdas 3-2-1',
    selectedDegrees: ALL_DEGREES,
    stringSets: ['3-2-1'],
    inversionMode: 'all_three',
    inversion: null,
    fretFrom: 0,
    fretTo: 17,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 4,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 12 },
  },
  {
    drillName: 'Tríadas diatónicas — voice leading, cuerdas 4-3-2',
    selectedDegrees: ALL_DEGREES,
    stringSets: ['4-3-2'],
    inversionMode: 'closest',
    inversion: null,
    fretFrom: 0,
    fretTo: 15,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 4,
    bpm: null,
    successCriteria: { version: 1, type: 'consecutive_repetitions', count: 6 },
  },
  {
    drillName: 'Tríadas diatónicas — voice leading, todas las cuerdas',
    selectedDegrees: ALL_DEGREES,
    stringSets: ALL_STRING_SETS,
    inversionMode: 'closest',
    inversion: null,
    fretFrom: 0,
    fretTo: 20,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 5,
    bpm: null,
    successCriteria: { version: 1, type: 'consecutive_repetitions', count: 8 },
  },
  {
    drillName: 'Tríadas diatónicas I-IV-V — modo BPM 80',
    selectedDegrees: [0, 3, 4],
    stringSets: ['4-3-2'],
    inversionMode: 'fixed',
    inversion: 'root',
    fretFrom: 0,
    fretTo: 12,
    advanceMode: 'bpm',
    beatsPerChord: 4,
    difficulty: 2,
    bpm: 80,
    successCriteria: { version: 1, type: 'bpm_target', bpm: 100 },
  },
  {
    drillName: 'Tríadas diatónicas — segunda inversión, cuerdas 5-4-3',
    selectedDegrees: ALL_DEGREES,
    stringSets: ['5-4-3'],
    inversionMode: 'fixed',
    inversion: 'second',
    fretFrom: 0,
    fretTo: 15,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 3,
    bpm: null,
    successCriteria: { version: 1, type: 'repetitions', count: 8 },
  },
  {
    drillName:
      'Tríadas diatónicas — repaso completo (todos los grados, las 3 inversiones, todas las cuerdas)',
    selectedDegrees: ALL_DEGREES,
    stringSets: ALL_STRING_SETS,
    inversionMode: 'all_three',
    inversion: null,
    fretFrom: 0,
    fretTo: 20,
    advanceMode: 'manual',
    beatsPerChord: 4,
    difficulty: 5,
    bpm: null,
    successCriteria: { version: 1, type: 'consecutive_repetitions', count: 6 },
  },
  {
    drillName: 'Tríadas diatónicas — voice leading, modo BPM 70',
    selectedDegrees: ALL_DEGREES,
    stringSets: ['4-3-2', '3-2-1'],
    inversionMode: 'closest',
    inversion: null,
    fretFrom: 0,
    fretTo: 17,
    advanceMode: 'bpm',
    beatsPerChord: 4,
    difficulty: 4,
    bpm: 70,
    successCriteria: { version: 1, type: 'bpm_target', bpm: 90 },
  },
]

// Same rationale as seedTriadShapeExercises() (dev-only, not Initial
// Content) — depends on Initial Content's C Mayor scale already existing
// (seedScalesLibrary in seed.ts), same dependency pattern seedCalendarPractices()
// already has on the "Un ejercicio de cada" template.
async function seedTriadChangesExercises(): Promise<void> {
  const category = await prisma.category.findFirst({ where: { name: 'Arpegios' } })
  const cMajor = await prisma.scale.findFirst({
    where: { root: 'C', scaleType: { name: 'Mayor' } },
  })
  if (!category || !cMajor) {
    console.log(
      '⚠ Category "Arpegios" or C Mayor scale not found — skipping triad_changes dev fixtures (run `npx prisma db seed` first)',
    )
    return
  }

  const existingNames = new Set(
    (
      await prisma.exercise.findMany({ where: { type: 'triad_changes' }, select: { name: true } })
    ).map((e) => e.name),
  )

  let created = 0
  for (const def of TRIAD_CHANGES_EXERCISE_DEFS) {
    if (existingNames.has(def.drillName)) continue

    let drill = await prisma.triadDrill.findFirst({ where: { name: def.drillName } })
    if (!drill) {
      drill = await prisma.triadDrill.create({
        data: {
          name: def.drillName,
          scaleId: cMajor.id,
          selectedDegrees: def.selectedDegrees,
          stringSets: def.stringSets,
          inversionMode: def.inversionMode,
          inversion: def.inversion,
          fretFrom: def.fretFrom,
          fretTo: def.fretTo,
          advanceMode: def.advanceMode,
          beatsPerChord: def.beatsPerChord,
          source: 'seed',
        },
      })
    }

    await prisma.exercise.create({
      data: {
        name: def.drillName,
        difficulty: def.difficulty,
        bpm: def.bpm,
        physicalIntensity: 2,
        isWarmup: false,
        successCriteria: def.successCriteria,
        instructions:
          '<p>Lee el grado, construye la tríada diatónica correspondiente y tócala sin perder el pulso. Nombra la función armónica antes de cambiar.</p>',
        type: 'triad_changes',
        payload: { version: 1, triadDrillId: drill.id },
        source: 'seed',
        categories: { create: [{ categoryId: category.id }] },
      },
    })
    created++
  }
  console.log(
    created > 0
      ? `✓ ${created} triad_changes exercise(s) created`
      : '✓ triad_changes dev fixtures already present',
  )
}

async function main() {
  await seedBulkStrummingPatterns()
  await seedCalendarPractices()
  await seedTriadShapeExercises()
  await seedTriadChangesExercises()
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
