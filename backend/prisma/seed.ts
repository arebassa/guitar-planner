import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CAGED_MAJOR_TEMPLATES,
  CAGED_MINOR_TEMPLATES,
  CAGED_SHAPE_LETTERS,
  ROOT_SEMITONES,
  cagedShapeLabel,
  transposeCagedShape,
  type CagedStringState,
} from './caged-shapes.js'
import { STRUMMING_COMBOS, buildStrummingPatterns } from './strumming-pattern-generator.js'
import {
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  TRIAD_INVERSIONS,
} from '../src/domain/model/triad-shape.entity.js'
import { computeCanonicalTriadShapeNotes } from '../src/domain/services/triad-shape-math.js'

const require = createRequire(import.meta.url)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const chordsDb = require('@tombatossals/chords-db/lib/guitar.json') as unknown

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

// Mirrors infrastructure/entrypoints/app.ts's own UPLOADS_ROOT fallback —
// deliberately not imported from there (that module also pulls in Fastify
// and friends, which this plain Prisma script has no reason to depend on).
const UPLOADS_ROOT = process.env['UPLOADS_ROOT'] ?? join(process.cwd(), 'uploads')

const FIXTURES_ROOT = join(dirname(fileURLToPath(import.meta.url)), 'fixtures')

// ─── Catalog values ────────────────────────────────────────────────────────────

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

// ─── Category tree ─────────────────────────────────────────────────────────────

type CatDef = { key: string; name: string; type: 'exercise' | 'tip' | 'shared'; parentKey?: string }

const categoryDefs: CatDef[] = [
  // Exercise root categories
  { key: 'tecnica', name: 'Técnica', type: 'exercise' },
  { key: 'escalas', name: 'Escalas y arpegios', type: 'exercise' },
  { key: 'acordes', name: 'Acordes', type: 'exercise' },
  { key: 'rasgueo', name: 'Rasgueo', type: 'exercise' },
  { key: 'fingerstyle', name: 'Fingerstyle', type: 'exercise' },
  { key: 'repertorio', name: 'Repertorio', type: 'exercise' },
  { key: 'teoria', name: 'Teoría y lectura', type: 'exercise' },
  // Técnica children
  { key: 'mano_derecha', name: 'Mano derecha', type: 'exercise', parentKey: 'tecnica' },
  { key: 'mano_izquierda', name: 'Mano izquierda', type: 'exercise', parentKey: 'tecnica' },
  { key: 'coordinacion', name: 'Coordinación', type: 'exercise', parentKey: 'tecnica' },
  // Acordes children
  { key: 'acordes_abiertos', name: 'Acordes abiertos', type: 'exercise', parentKey: 'acordes' },
  { key: 'cejillas', name: 'Cejillas', type: 'exercise', parentKey: 'acordes' },
  { key: 'acordes_jazz', name: 'Acordes de jazz', type: 'exercise', parentKey: 'acordes' },
  // Escalas children
  { key: 'escala_mayor', name: 'Escala mayor', type: 'exercise', parentKey: 'escalas' },
  { key: 'escala_menor', name: 'Escala menor', type: 'exercise', parentKey: 'escalas' },
  { key: 'modos', name: 'Modos', type: 'exercise', parentKey: 'escalas' },
  { key: 'pentatonica', name: 'Pentatónica', type: 'exercise', parentKey: 'escalas' },
  { key: 'arpegios', name: 'Arpegios', type: 'exercise', parentKey: 'escalas' },
  // Tip categories
  { key: 'tip_postura', name: 'Postura y técnica', type: 'tip' },
  { key: 'tip_habitos', name: 'Hábitos de práctica', type: 'tip' },
  { key: 'tip_teoria', name: 'Teoría', type: 'tip' },
]

// ─── Exercises ─────────────────────────────────────────────────────────────────

type StrummingPayloadV1 = {
  version: 1
  timeSignature: '4/4' | '3/4' | '2/4' | '6/8'
  subdivision: 'eighth' | 'sixteenth'
  bars: number
  generationMode: 'fixed' | 'random'
  pattern: {
    beat: number
    stroke: 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'
  }[]
  randomConstraints: null
}

type ChordChangesPayloadV1 = {
  version: 1
  chords: { chordId: string; fingeringId: string | null }[]
  sequenceType: 'sequential' | 'random'
  generationMode: 'fixed' | 'random'
  sequence: { chordId: string; fingeringId: string | null }[] | null
  randomConstraints: null
}

type ChordProgressionPayloadV1 = {
  version: 1
  mode: 'major' | 'minor'
  degrees: { degree: number; quality: string }[]
  strummingPatternRef: string | null
  generationMode: 'fixed' | 'random'
  randomConstraints: null
}

type FretboardDrillDef = {
  key: string
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: string[]
  noteCount: number | null
  timer:
    | { mode: 'free' }
    | { mode: 'countdown'; seconds: number }
    | { mode: 'metronome'; bpm: number }
  answerMode:
    | { mode: 'pool_only' }
    | { mode: 'all_chromatic' }
    | { mode: 'multiple_choice'; choiceCount: number }
  onWrongAnswer: 'auto_advance' | 'manual_advance' | 'block_until_correct'
}

type SweepDrillDef = {
  key: string
  name: string
  allowedNotes: string[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: { mode: 'free' } | { mode: 'countdown'; seconds: number }
  noteCount: number | null
}

// finger 1-4, fret 0-22, string 1-6 (app convention: 1 = high e, 6 = low E) —
// mirrors SpiderwalkStep (backend/src/domain/model/spiderwalk-drill.entity.ts, ADR-0050).
type SpiderwalkStepDef = {
  finger: number
  fret: number
  string: number
  technique: 'hammer_on' | 'pull_off' | 'alternate_picking' | 'free_picking'
}

type SpiderwalkDrillDef = {
  key: string
  name: string
  steps: SpiderwalkStepDef[]
}

const spiderwalkDrillDefs: SpiderwalkDrillDef[] = [
  {
    key: 'cromatico_1234',
    name: 'Spiderwalk cromático 1-2-3-4 (las 6 cuerdas)',
    // Classic left-hand drill: one finger per fret (1-2-3-4), moved string by
    // string from the low E up to the high e, alternate picking throughout.
    steps: [6, 5, 4, 3, 2, 1].flatMap((string) =>
      [1, 2, 3, 4].map((fret) => ({
        finger: fret,
        fret,
        string,
        technique: 'alternate_picking' as const,
      })),
    ),
  },
  {
    key: 'ligados_cuerda_3',
    name: 'Spiderwalk con ligados — hammer-on y pull-off (cuerda 3)',
    // One string, ascending hammer-ons 1-2-3-4 then descending pull-offs
    // back down — isolates ligado technique from picking.
    steps: [
      { finger: 1, fret: 1, string: 3, technique: 'free_picking' as const },
      { finger: 2, fret: 2, string: 3, technique: 'hammer_on' as const },
      { finger: 3, fret: 3, string: 3, technique: 'hammer_on' as const },
      { finger: 4, fret: 4, string: 3, technique: 'hammer_on' as const },
      { finger: 3, fret: 3, string: 3, technique: 'pull_off' as const },
      { finger: 2, fret: 2, string: 3, technique: 'pull_off' as const },
      { finger: 1, fret: 1, string: 3, technique: 'pull_off' as const },
    ],
  },
]

const sweepDrillDefs: SweepDrillDef[] = [
  {
    key: 'sweep_naturales',
    name: 'Sweep — notas naturales (mástil completo)',
    allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    strings: [1, 2, 3, 4, 5, 6],
    fretFrom: 0,
    fretTo: 12,
    timer: { mode: 'countdown', seconds: 8 },
    noteCount: 20,
  },
  {
    key: 'sweep_sostenidos',
    name: 'Sweep — sostenidos (primeros 5 trastes)',
    allowedNotes: ['C#', 'D#', 'F#', 'G#', 'A#'],
    strings: [1, 2, 3, 4, 5, 6],
    fretFrom: 0,
    fretTo: 5,
    timer: { mode: 'free' },
    noteCount: null,
  },
]

const fretboardDrillDefs: FretboardDrillDef[] = [
  {
    key: 'agudas_5_trastes',
    name: 'Cuerdas agudas — primeros 5 trastes',
    fretFrom: 0,
    fretTo: 5,
    strings: [1, 2, 3],
    allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    noteCount: 20,
    timer: { mode: 'free' },
    answerMode: { mode: 'pool_only' },
    onWrongAnswer: 'auto_advance',
  },
  {
    key: 'naturales_mastil_completo',
    name: 'Notas naturales — mástil completo (0–12)',
    fretFrom: 0,
    fretTo: 12,
    strings: [1, 2, 3, 4, 5, 6],
    allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    noteCount: 30,
    timer: { mode: 'countdown', seconds: 90 },
    answerMode: { mode: 'pool_only' },
    onWrongAnswer: 'auto_advance',
  },
  {
    key: 'multiple_choice_12_notas',
    name: 'Opciones múltiples — 12 notas cromáticas',
    fretFrom: 0,
    fretTo: 12,
    strings: [1, 2, 3, 4, 5, 6],
    allowedNotes: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    noteCount: 20,
    timer: { mode: 'metronome', bpm: 60 },
    answerMode: { mode: 'multiple_choice', choiceCount: 4 },
    onWrongAnswer: 'auto_advance',
  },
  {
    key: 'graves_5_a_12',
    name: 'Cuerdas graves — trastes 5 a 12',
    fretFrom: 5,
    fretTo: 12,
    strings: [4, 5, 6],
    allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    noteCount: 20,
    timer: { mode: 'free' },
    answerMode: { mode: 'pool_only' },
    onWrongAnswer: 'manual_advance',
  },
  {
    key: 'cromatico_sin_pistas',
    name: 'Reto cromático — sin pistas',
    fretFrom: 0,
    fretTo: 12,
    strings: [1, 2, 3, 4, 5, 6],
    allowedNotes: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    noteCount: null,
    timer: { mode: 'countdown', seconds: 60 },
    answerMode: { mode: 'all_chromatic' },
    onWrongAnswer: 'block_until_correct',
  },
]

type ExDef = {
  name: string
  difficulty: number
  bpm?: number
  successCriterionText?: string
  successCriterionType?:
    | 'free'
    | 'bpm_target'
    | 'repetitions'
    | 'consecutive_repetitions'
    | 'checklist'
  successCriterionBpm?: number
  successCriterionCount?: number
  successCriterionItems?: string[]
  categoryKeys: string[]
  type?:
    | 'free'
    | 'strumming'
    | 'fretboard_notes'
    | 'fretboard_sweep'
    | 'degree_changes'
    | 'chord_changes'
    | 'chord_progression'
    | 'spiderwalk'
  strummingPayload?: StrummingPayloadV1
  fretboardDrillKey?: string
  sweepDrillKey?: string
  spiderwalkDrillKey?: string
  chordChangesPayload?: ChordChangesPayloadV1
  chordProgressionPayload?: ChordProgressionPayloadV1
  physicalIntensity?: number
  isWarmup?: boolean
  instructions?: string
}

type SeedSuccessCriteria =
  | { version: 1; type: 'free'; content: string }
  | { version: 1; type: 'bpm_target'; bpm: number }
  | { version: 1; type: 'repetitions' | 'consecutive_repetitions'; count: number }
  | { version: 1; type: 'checklist'; items: string[] }

type SeedExerciseType =
  | NonNullable<ExDef['type']>
  | 'scales'
  | 'sight_reading'
  | 'repertoire'
  | 'caged'
  | 'looper'
  | 'guitar_pro'

function buildSeedSuccessCriteria(ex: ExDef): SeedSuccessCriteria {
  if (ex.successCriterionType === 'bpm_target') {
    return { version: 1, type: 'bpm_target', bpm: ex.successCriterionBpm ?? ex.bpm ?? 80 }
  }

  if (
    (ex.successCriterionType === 'repetitions' ||
      ex.successCriterionType === 'consecutive_repetitions') &&
    ex.successCriterionCount != null
  ) {
    return { version: 1, type: ex.successCriterionType, count: ex.successCriterionCount }
  }

  if (ex.successCriterionType === 'checklist' && ex.successCriterionItems?.length) {
    return { version: 1, type: 'checklist', items: ex.successCriterionItems }
  }

  return {
    version: 1,
    type: 'free',
    content: ex.successCriterionText ?? `Completa "${ex.name}" manteniendo control y limpieza.`,
  }
}

function defaultExerciseInstructions(ex: {
  name: string
  type?: SeedExerciseType
  bpm?: number
}): string {
  const tempo = ex.bpm ? ` Usa el metrónomo a ${ex.bpm} bpm como punto de partida.` : ''

  switch (ex.type ?? 'free') {
    case 'strumming':
      return `<p>Trabaja el patrón de rasgueo manteniendo la mano derecha en movimiento continuo.${tempo} Cuenta en voz alta y prioriza el pulso antes que la velocidad.</p>`
    case 'fretboard_notes':
      return '<p>Identifica cada nota antes de responder. Mantén la vista en el mástil, evita adivinar y busca precisión estable antes de subir la velocidad.</p>'
    case 'fretboard_sweep':
      return '<p>Recorre el mástil localizando la nota objetivo en cada cuerda. Di el nombre de la nota en voz alta y confirma la posición antes de avanzar.</p>'
    case 'chord_changes':
      return `<p>Prepara la forma del siguiente acorde antes del cambio.${tempo} Mantén el ritmo aunque algún acorde no salga perfecto y revisa después los dedos que llegan tarde.</p>`
    case 'chord_progression':
      return `<p>Toca la progresión completa sin detenerte entre acordes.${tempo} Escucha la continuidad armónica y mantén el patrón de acompañamiento regular.</p>`
    case 'degree_changes':
      return `<p>Lee el grado, construye el acorde correspondiente y tócalo sin perder el pulso.${tempo} Nombra la función armónica antes de cambiar.</p>`
    case 'spiderwalk':
      return `<p>Recorre el patrón siguiendo el orden exacto de dedos, trastes y cuerdas.${tempo} Prioriza la limpieza de los ligados antes de subir el tempo, y mantén cada dedo asignado a su traste.</p>`
    case 'scales':
      return `<p>Toca la escala con digitación estable, sonido uniforme y alternancia limpia.${tempo} Vigila los cambios de cuerda y vuelve lento si aparece tensión.</p>`
    case 'sight_reading':
      return `<p>Observa la tonalidad y la posición antes de empezar. Cuando arranque el ejercicio, sigue leyendo hacia delante y evita parar aunque haya errores.</p>`
    case 'repertoire':
      return '<p>Toca la pieza o fragmento de principio a fin. Marca después los compases inseguros para trabajarlos por separado.</p>'
    case 'caged':
      return `<p>Toca cada forma CAGED cuando aparezca su letra, manteniendo el mismo acorde en todo el mástil.${tempo} Antes de pulsar "Pista", intenta recordar la digitación de memoria.</p>`
    case 'looper':
      return '<p>Toca junto a la grabación durante todo el segmento en bucle. Escucha primero una vuelta completa antes de tocar, y usa "Siguiente segmento" cuando quieras avanzar.</p>'
    case 'guitar_pro':
      return '<p>Sigue la tablatura de principio a fin. Escucha primero la pista completa antes de tocar, y marca después los compases que necesiten trabajo por separado.</p>'
    case 'free':
    default:
      return `<p>Trabaja "${ex.name}" con atención al sonido, postura relajada y tempo estable.${tempo} Detente si aparece tensión y repite en bloques cortos.</p>`
  }
}

const exerciseDefs: ExDef[] = [
  // Mano izquierda
  {
    name: 'Ejercicio cromático (1-2-3-4)',
    difficulty: 1,
    bpm: 60,
    successCriterionText: 'Todos los dedos caen limpios sin tensión a 80 bpm',
    categoryKeys: ['mano_izquierda'],
    instructions:
      '<p>Un dedo por traste (1-2-3-4), manos relajadas. Empieza lento y sube el metrónomo de 4 en 4 bpm. Vigila que no se levanten los dedos que ya han pulsado.</p>',
  },
  {
    name: 'Ligados ascendentes y descendentes',
    difficulty: 3,
    bpm: 80,
    successCriterionText: 'Sonido uniforme entre notas picadas y ligadas',
    categoryKeys: ['mano_izquierda', 'tecnica'],
  },
  // Spiderwalk — type: spiderwalk (references a SpiderwalkDrill by key)
  {
    name: 'Spiderwalk cromático 1-2-3-4',
    difficulty: 2,
    bpm: 70,
    successCriterionType: 'bpm_target' as const,
    successCriterionBpm: 100,
    categoryKeys: ['mano_izquierda', 'coordinacion'],
    type: 'spiderwalk' as const,
    physicalIntensity: 3,
    spiderwalkDrillKey: 'cromatico_1234',
  },
  {
    name: 'Spiderwalk con ligados (hammer-on / pull-off)',
    difficulty: 3,
    bpm: 70,
    successCriterionText: 'Sonido uniforme entre notas ligadas y picadas, sin perder el pulso',
    categoryKeys: ['mano_izquierda'],
    type: 'spiderwalk' as const,
    physicalIntensity: 3,
    spiderwalkDrillKey: 'ligados_cuerda_3',
  },
  {
    name: 'Vibrato básico',
    difficulty: 3,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Amplitud del vibrato consistente en todas las cuerdas',
      'Afinación estable — sin subir ni bajar de la nota objetivo',
      'Velocidad de oscilación uniforme sin acelerarse',
    ],
    categoryKeys: ['mano_izquierda'],
  },
  // Mano derecha
  {
    name: 'Trémolo p-a-m-i',
    difficulty: 4,
    bpm: 72,
    successCriterionText: 'Pulso uniforme, notas diferenciadas a 100 bpm',
    categoryKeys: ['mano_derecha'],
  },
  {
    name: 'Apoyando vs. tirando',
    difficulty: 2,
    bpm: 60,
    successCriterionText: 'Sonido diferenciado y limpio en ambas técnicas a 80 bpm',
    categoryKeys: ['mano_derecha'],
  },
  // Coordinación
  {
    name: 'Sincronización manos (escala Do mayor)',
    difficulty: 2,
    bpm: 70,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Ambas manos atacan simultáneamente — sin retardos audibles',
      'Sin notas dobles por presión tardía del dedo',
      'Tempo constante de principio a fin con metrónomo',
    ],
    categoryKeys: ['coordinacion', 'escala_mayor'],
  },
  // Escalas
  {
    name: 'Escala mayor — posición 1 (Do)',
    difficulty: 2,
    bpm: 80,
    successCriterionText: 'Limpia a 120 bpm con metrónomo',
    categoryKeys: ['escala_mayor'],
  },
  {
    name: 'Pentatónica menor — posición 1 (La)',
    difficulty: 2,
    bpm: 90,
    successCriterionText: 'Limpia a 120 bpm ascendente y descendente con metrónomo',
    categoryKeys: ['pentatonica'],
  },
  {
    name: 'Escala menor natural — posición 1',
    difficulty: 2,
    bpm: 80,
    successCriterionText: 'Todas las notas claras a 100 bpm con metrónomo',
    categoryKeys: ['escala_menor'],
  },
  {
    name: 'Modo dórico — patrón básico',
    difficulty: 3,
    bpm: 70,
    successCriterionText: 'Patrón limpio a 90 bpm, reconocible el color modal',
    categoryKeys: ['modos'],
  },
  // Arpegios
  {
    name: 'Arpegio Am7 — patrón p-i-m-a',
    difficulty: 3,
    bpm: 60,
    successCriterionText: 'Notas claras, sin silenciar cuerdas adyacentes',
    categoryKeys: ['arpegios'],
  },
  {
    name: 'Arpegio mayor 4 cuerdas (Do-Mi-Sol)',
    difficulty: 2,
    bpm: 72,
    successCriterionText: 'Flujo continuo sin pausas entre cuerdas a 90 bpm',
    categoryKeys: ['arpegios'],
  },
  // Acordes
  {
    name: 'Cambios de acorde abierto (G-C-D-Em)',
    difficulty: 2,
    successCriterionText: '4 cambios por minuto sin pausas',
    categoryKeys: ['acordes_abiertos'],
  },
  {
    name: 'Cejilla F mayor',
    difficulty: 4,
    bpm: 60,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Las 6 cuerdas suenan sin buzz',
      'Primer dedo bien apoyado a lo largo del traste',
      'Muñeca baja para facilitar el arco de dedos',
      'Cambio fluido desde el acorde anterior sin pausa',
    ],
    categoryKeys: ['cejillas'],
  },
  {
    name: 'Cejilla Bm',
    difficulty: 3,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Las 4 cuerdas superiores suenan sin buzz en el 2º traste',
      'Primer dedo apoyado firmemente en el 2º traste',
      'Cambio fluido desde el acorde anterior sin pausa',
    ],
    categoryKeys: ['cejillas'],
  },
  {
    name: 'Acordes de jazz — Maj7, m7, dom7',
    difficulty: 4,
    successCriterionText: 'Cambios fluidos entre las tres calidades en 4 tonalidades distintas',
    categoryKeys: ['acordes_jazz'],
  },
  // Rasgueo — strumming type
  {
    name: 'Rasgueo básico D-DU-UDU',
    difficulty: 1,
    bpm: 80,
    successCriterionType: 'bpm_target' as const,
    successCriterionBpm: 120,
    categoryKeys: ['rasgueo'],
    type: 'strumming' as const,
    strummingPayload: {
      version: 1 as const,
      timeSignature: '4/4' as const,
      subdivision: 'eighth' as const,
      bars: 1,
      generationMode: 'fixed' as const,
      // Positions 0-7 = beat 1, 1&, 2, 2&, 3, 3&, 4, 4&
      pattern: [
        { beat: 0, stroke: 'down' as const }, // beat 1
        { beat: 2, stroke: 'down' as const }, // beat 2
        { beat: 3, stroke: 'up' as const }, // beat 2&
        { beat: 5, stroke: 'up' as const }, // beat 3&
        { beat: 6, stroke: 'down' as const }, // beat 4
        { beat: 7, stroke: 'up' as const }, // beat 4&
      ],
      randomConstraints: null,
    },
  },
  {
    name: 'Rasgueo pop 4/4 — DDUUDU',
    difficulty: 2,
    bpm: 90,
    successCriterionText: 'Pulso uniforme a 120 bpm sin cortarse en el giro de mano',
    categoryKeys: ['rasgueo'],
    type: 'strumming' as const,
    strummingPayload: {
      version: 1 as const,
      timeSignature: '4/4' as const,
      subdivision: 'eighth' as const,
      bars: 1,
      generationMode: 'fixed' as const,
      // D-D-U-U-D-U
      pattern: [
        { beat: 0, stroke: 'down' as const },
        { beat: 2, stroke: 'down' as const },
        { beat: 3, stroke: 'up' as const },
        { beat: 4, stroke: 'up' as const },
        { beat: 6, stroke: 'down' as const },
        { beat: 7, stroke: 'up' as const },
      ],
      randomConstraints: null,
    },
  },
  {
    name: 'Rasgueo vals 3/4 — DUU',
    difficulty: 2,
    bpm: 100,
    successCriterionText: 'Acento marcado en el primer tiempo, flujo circular a 120 bpm',
    categoryKeys: ['rasgueo'],
    type: 'strumming' as const,
    strummingPayload: {
      version: 1 as const,
      timeSignature: '3/4' as const,
      subdivision: 'eighth' as const,
      bars: 1,
      generationMode: 'fixed' as const,
      // Positions 0-5 = beat 1, 1&, 2, 2&, 3, 3&
      pattern: [
        { beat: 0, stroke: 'accent_down' as const }, // beat 1 (acento)
        { beat: 2, stroke: 'up' as const }, // beat 2
        { beat: 4, stroke: 'up' as const }, // beat 3
      ],
      randomConstraints: null,
    },
  },
  {
    name: 'Rasgueo flamenco rumba 4/4',
    difficulty: 3,
    bpm: 85,
    successCriterionText: 'Patrón limpio a 100 bpm con acento en los tiempos fuertes',
    categoryKeys: ['rasgueo'],
    type: 'strumming' as const,
    strummingPayload: {
      version: 1 as const,
      timeSignature: '4/4' as const,
      subdivision: 'sixteenth' as const,
      bars: 1,
      generationMode: 'fixed' as const,
      // Positions 0-15 = 16 sixteenth notes
      // Rumba pattern: D . . . D . D U . U D . U . . .
      pattern: [
        { beat: 0, stroke: 'down' as const },
        { beat: 4, stroke: 'down' as const },
        { beat: 6, stroke: 'down' as const },
        { beat: 7, stroke: 'up' as const },
        { beat: 9, stroke: 'up' as const },
        { beat: 10, stroke: 'down' as const },
        { beat: 12, stroke: 'up' as const },
      ],
      randomConstraints: null,
    },
  },
  // Notas en el mástil — fretboard_notes type (reference FretboardDrill by key)
  {
    name: 'Notas en cuerdas agudas — primeros 5 trastes',
    difficulty: 1,
    categoryKeys: ['teoria'],
    type: 'fretboard_notes' as const,
    physicalIntensity: 0,
    successCriterionType: 'repetitions' as const,
    successCriterionCount: 20,
    fretboardDrillKey: 'agudas_5_trastes',
  },
  {
    name: 'Notas naturales en todo el mástil (0–12)',
    difficulty: 2,
    categoryKeys: ['teoria'],
    type: 'fretboard_notes' as const,
    physicalIntensity: 0,
    successCriterionType: 'repetitions' as const,
    successCriterionCount: 30,
    fretboardDrillKey: 'naturales_mastil_completo',
  },
  {
    name: 'Identificación con opciones múltiples — 12 notas',
    difficulty: 3,
    categoryKeys: ['teoria'],
    type: 'fretboard_notes' as const,
    physicalIntensity: 0,
    successCriterionType: 'repetitions' as const,
    successCriterionCount: 20,
    fretboardDrillKey: 'multiple_choice_12_notas',
  },
  {
    name: 'Notas en cuerdas graves — trastes 5 a 12',
    difficulty: 2,
    categoryKeys: ['teoria'],
    type: 'fretboard_notes' as const,
    physicalIntensity: 0,
    successCriterionType: 'repetitions' as const,
    successCriterionCount: 20,
    fretboardDrillKey: 'graves_5_a_12',
  },
  {
    name: 'Reto cromático — sin pistas',
    difficulty: 4,
    categoryKeys: ['teoria'],
    type: 'fretboard_notes' as const,
    physicalIntensity: 0,
    successCriterionType: 'consecutive_repetitions' as const,
    successCriterionCount: 10,
    fretboardDrillKey: 'cromatico_sin_pistas',
  },
  // Chord changes (type: chord_changes)
  {
    name: 'Cambios G-C-D-Em (pop en Sol)',
    difficulty: 2,
    bpm: 80,
    successCriterionType: 'consecutive_repetitions' as const,
    successCriterionCount: 8,
    categoryKeys: ['acordes_abiertos'],
    type: 'chord_changes' as const,
    physicalIntensity: 2,
    chordChangesPayload: {
      version: 1 as const,
      chords: [
        { chordId: 'g', fingeringId: null },
        { chordId: 'c', fingeringId: null },
        { chordId: 'd', fingeringId: null },
        { chordId: 'em', fingeringId: null },
      ],
      sequenceType: 'sequential' as const,
      generationMode: 'random' as const,
      sequence: null,
      randomConstraints: null,
    },
  },
  {
    name: 'Cambios Am-F-C-G (pop en La menor)',
    difficulty: 2,
    bpm: 70,
    successCriterionText: '4 cambios por compás sin pausas a 90 bpm',
    categoryKeys: ['acordes_abiertos'],
    type: 'chord_changes' as const,
    physicalIntensity: 2,
    chordChangesPayload: {
      version: 1 as const,
      chords: [
        { chordId: 'am', fingeringId: null },
        { chordId: 'f', fingeringId: null },
        { chordId: 'c', fingeringId: null },
        { chordId: 'g', fingeringId: null },
      ],
      sequenceType: 'sequential' as const,
      generationMode: 'random' as const,
      sequence: null,
      randomConstraints: null,
    },
  },
  // Chord progressions (type: chord_progression — degree-based)
  {
    name: 'Progresión I-IV-V-I en mayor',
    difficulty: 2,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Mantiene el patrón de rasgueo durante toda la progresión',
      'No hay pausas entre el V y el I final',
      'Cada acorde conserva su función armónica reconocible',
    ],
    categoryKeys: ['acordes'],
    type: 'chord_progression' as const,
    physicalIntensity: 2,
    chordProgressionPayload: {
      version: 1 as const,
      mode: 'major' as const,
      degrees: [
        { degree: 1, quality: 'major' },
        { degree: 4, quality: 'major' },
        { degree: 5, quality: 'dominant7' },
        { degree: 1, quality: 'major' },
      ],
      strummingPatternRef: null,
      generationMode: 'fixed' as const,
      randomConstraints: null,
    },
  },
  {
    name: 'Progresión i-iv-V-i en menor',
    difficulty: 2,
    successCriterionText: 'Encadenar la progresión en La m, Mi m y Si m fluidamente',
    categoryKeys: ['acordes'],
    type: 'chord_progression' as const,
    physicalIntensity: 2,
    chordProgressionPayload: {
      version: 1 as const,
      mode: 'minor' as const,
      degrees: [
        { degree: 1, quality: 'minor' },
        { degree: 4, quality: 'minor' },
        { degree: 5, quality: 'dominant7' },
        { degree: 1, quality: 'minor' },
      ],
      strummingPatternRef: null,
      generationMode: 'fixed' as const,
      randomConstraints: null,
    },
  },
  // Fretboard sweep (type: fretboard_sweep — note location across all strings)
  {
    name: 'Sweep de mástil — notas naturales',
    difficulty: 2,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Localiza la nota en las 6 cuerdas',
      'Nombra la nota antes de tocarla',
      'No repite cuerda por duda o corrección',
    ],
    categoryKeys: ['teoria'],
    type: 'fretboard_sweep' as const,
    physicalIntensity: 1,
    sweepDrillKey: 'sweep_naturales',
  },
  {
    name: 'Sweep de mástil — sostenidos',
    difficulty: 3,
    successCriterionText: 'Encontrar cada sostenido en las 6 cuerdas',
    categoryKeys: ['teoria'],
    type: 'fretboard_sweep' as const,
    physicalIntensity: 1,
    sweepDrillKey: 'sweep_sostenidos',
  },
  // Degree changes (type: degree_changes — references the seeded DegreesDrill)
  {
    name: 'Cambios de grado — Do mayor I IV V',
    difficulty: 2,
    bpm: 80,
    successCriterionType: 'bpm_target' as const,
    successCriterionBpm: 90,
    categoryKeys: ['acordes'],
    type: 'degree_changes' as const,
    physicalIntensity: 0,
  },
  // Fingerstyle
  {
    name: 'Patrón fingerstyle p-i-m-a básico',
    difficulty: 2,
    bpm: 60,
    successCriterionType: 'checklist' as const,
    successCriterionItems: [
      'Pulso continuo sin pausas a 80 bpm',
      'Cada dedo toca exclusivamente su cuerda asignada',
      'Pulgar independiente — no se mueve al activar los dedos',
      'Sin silenciar cuerdas adyacentes por rozamiento',
    ],
    categoryKeys: ['fingerstyle', 'mano_derecha'],
  },
  {
    name: 'Independencia pulgar-dedos',
    difficulty: 3,
    bpm: 70,
    successCriterionText: 'Melodía en agudos y bajo simultáneos sin arrastrar',
    categoryKeys: ['fingerstyle', 'coordinacion'],
  },
]

const extraSeedExerciseDefaults = [
  {
    name: 'Escala Do Mayor — posición 1',
    type: 'scales' as const,
    bpm: 80,
    successCriteria: {
      version: 1 as const,
      type: 'repetitions' as const,
      count: 3,
    },
  },
  {
    name: 'Pentatónica La menor — posición 1',
    type: 'scales' as const,
    bpm: 90,
    successCriteria: {
      version: 1 as const,
      type: 'bpm_target' as const,
      bpm: 120,
    },
  },
  {
    name: 'Lectura a primera vista — Do mayor pos. 1',
    type: 'sight_reading' as const,
    bpm: 70,
    successCriteria: {
      version: 1 as const,
      type: 'consecutive_repetitions' as const,
      count: 4,
    },
  },
  {
    name: 'Repertorio — pieza de ejemplo',
    type: 'repertoire' as const,
    successCriteria: {
      version: 1 as const,
      type: 'free' as const,
      content: 'Toca la pieza de principio a fin, sin parar',
    },
  },
]

async function backfillSeedExerciseExecutionFields(): Promise<void> {
  const defaults = [
    ...exerciseDefs.map((ex) => {
      const type = ex.type ?? 'free'
      return {
        name: ex.name,
        instructions: ex.instructions ?? defaultExerciseInstructions({ ...ex, type }),
        successCriteria: buildSeedSuccessCriteria(ex),
      }
    }),
    ...extraSeedExerciseDefaults.map((ex) => ({
      name: ex.name,
      instructions: defaultExerciseInstructions(ex),
      successCriteria: ex.successCriteria,
    })),
  ]

  let updated = 0
  for (const ex of defaults) {
    const current = await prisma.exercise.findFirst({
      where: { name: ex.name },
      select: { id: true, instructions: true, successCriteria: true },
    })
    if (!current) continue

    const data: { instructions?: string; successCriteria?: typeof ex.successCriteria } = {}
    if (!current.instructions || current.instructions.trim().length === 0) {
      data.instructions = ex.instructions
    }
    data.successCriteria = ex.successCriteria
    if (Object.keys(data).length === 0) continue

    await prisma.exercise.update({ where: { id: current.id }, data })
    await prisma.plannedExercise.updateMany({
      where: { exerciseId: current.id, execution: null },
      data: { snapshotSuccessCriteria: ex.successCriteria as object },
    })
    updated += 1
  }

  if (updated > 0) {
    console.log(`✓ ${updated} seed exercises backfilled with execution fields`)
  }
}

// ─── Chords ────────────────────────────────────────────────────────────────────
//
// Unlike every other library entity (a modest curated sample), the Chord
// library is Initial Content's one deliberate exception: as complete as the
// chords-db source allows (ADR-0065, issue #468) — every root × suffix combo
// it provides (529 at time of writing), not a hand-picked subset.

type ChordsDbPosition = {
  frets: number[]
  fingers: number[]
  baseFret: number
  barres: number[]
  capo?: boolean
  midi?: number[]
}

type ChordsDbEntry = { key: string; suffix: string; positions: ChordsDbPosition[] }

// chords-db suffixes concatenate directly onto the root to form a
// conventional chord name for every case except the two that don't carry
// their own suffix text: 'major' (no suffix at all) and 'minor' (just 'm').
// Verified against the full 529-entry set: zero name collisions, zero slug
// collisions once run through the same slugification chordDefs uses below.
function resolveChordName(key: string, suffix: string): string {
  if (suffix === 'major') return key
  if (suffix === 'minor') return `${key}m`
  return `${key}${suffix}`
}

function parseChordRootAndQuality(name: string): { root: string; quality: string } {
  const i = name.length > 1 && (name[1] === '#' || name[1] === 'b') ? 2 : 1
  const root = name.slice(0, i)
  const suffix = name.slice(i)
  return { root, quality: suffix === '' ? 'major' : suffix }
}

const allChordsDbEntries: ChordsDbEntry[] = Object.values(
  (chordsDb as { chords: Record<string, ChordsDbEntry[]> }).chords,
).flat()
const ALL_CHORD_NAMES = allChordsDbEntries.map((e) => resolveChordName(e.key, e.suffix))

// Use the same slug IDs as the old frontend ChordService for backward compat
const chordDefs = ALL_CHORD_NAMES.map((name) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
  name,
  ...parseChordRootAndQuality(name),
}))

// ─── Tips ──────────────────────────────────────────────────────────────────────

type TipDef = { content: string; categoryKey: string }

const tipDefs: TipDef[] = [
  {
    content:
      '<p>Practica siempre con metrónomo aunque vayas despacio. La velocidad es consecuencia de la precisión, no al revés.</p>',
    categoryKey: 'tip_habitos',
  },
  {
    content:
      '<p>Cuando un pasaje te cueste, divide el problema: primero mano izquierda sola, luego derecha sola, luego ambas a la mitad de tempo.</p>',
    categoryKey: 'tip_habitos',
  },
  {
    content:
      '<p>Practica en bloques cortos de 25 minutos con descanso de 5. La práctica distribuida supera en retención a las sesiones largas sin parar.</p>',
    categoryKey: 'tip_habitos',
  },
  {
    content:
      '<p>Mantén el pulgar de la mano izquierda en la parte central del mástil, opuesto al dedo medio. Evita que sobresalga por encima del mástil.</p>',
    categoryKey: 'tip_postura',
  },
  {
    content:
      '<p>La tensión es el enemigo de la velocidad. Si notas tensión en el antebrazo, para, sacude la mano y retoma a un tempo más lento.</p>',
    categoryKey: 'tip_postura',
  },
  {
    content:
      '<p>Los acordes de jazz se tocan habitualmente en cuatro o cinco cuerdas — no tienes que sonar las 6. Busca las voicings que omiten la quinta en el bajo.</p>',
    categoryKey: 'tip_teoria',
  },
]

// ─── Main ──────────────────────────────────────────────────────────────────────

// All 13 current ExerciseTypes — single source of truth for the "Un
// ejercicio de cada" template's pinned blocks, used both when building it
// fresh and when repairing an existing one. Previously duplicated in two
// places and had drifted out of sync (missing 'looper' in both — issue
// #469); keeping exactly one list here is the actual fix, not just adding
// the missing entry.
const ONE_OF_EACH_TYPES = [
  'free',
  'strumming',
  'scales',
  'chord_progression',
  'chord_changes',
  'repertoire',
  'fretboard_notes',
  'fretboard_sweep',
  'degree_changes',
  'sight_reading',
  'spiderwalk',
  'caged',
  'looper',
  'guitar_pro',
]

// Prefers a seed-created (source: 'seed') exercise of this type over any
// other match, before falling back to "oldest of this type" — a dev/test
// instance routinely accumulates its own exercises of the same type (E2E
// fixtures, manual testing), and picking merely "the oldest one" can pin a
// stray non-curated exercise into this template instead of the intended
// Initial Content example (confirmed happening in practice for 'looper' —
// issue #469).
async function findOneOfEachPinCandidate(type: string): Promise<{ id: string } | null> {
  // id as a secondary sort key: several seed exercises of the same type
  // (e.g. the 5 fretboard_notes examples) share an identical createdAt down
  // to the millisecond from the bulk-creation loop, and Postgres doesn't
  // guarantee a stable tie order — without this, "the oldest of this type"
  // could resolve to a different row on every run, making this template
  // spuriously look "changed" and get rebuilt every time (breaks the true
  // no-op re-run guarantee, ADR-0065).
  const seedExercise = await prisma.exercise.findFirst({
    where: { type, source: 'seed' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  })
  if (seedExercise) return seedExercise
  return prisma.exercise.findFirst({
    where: { type },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  })
}

// ─── Metronome presets (ADR-0064) ──────────────────────────────────────────────

const metronomePresetDefs = [
  {
    name: 'Click básico',
    mode: 'basic',
    timeSignature: '4/4',
    beats: [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
    ],
  },
]

// Per-item by name — a new preset added to metronomePresetDefs later is
// created on the next run without touching the ones that already exist.
async function seedMetronomePresets(): Promise<void> {
  let created = 0
  for (const def of metronomePresetDefs) {
    const existing = await prisma.metronomePreset.findFirst({ where: { name: def.name } })
    if (existing) continue
    await prisma.metronomePreset.create({ data: { ...def, source: 'seed' } })
    created++
  }
  console.log(
    created > 0
      ? `✓ ${created} metronome preset(s) created`
      : '✓ Metronome presets already seeded — skipping',
  )
}

// Per-item by name (each generated pattern has a deterministic unique name,
// e.g. "4/4 Corcheas — Patrón 01") — fetches existing names once rather than
// querying per item, since this can generate up to 400 rows.
// Initial Content keeps only a small representative sample (1 per
// time-signature/subdivision combo — the same first, deterministic pattern
// dev-fixtures.ts's fuller set would also generate) so the library page
// isn't empty on a fresh install. The full 400-pattern combinatorial set is
// Dev Fixtures (ADR-0065) — see dev-fixtures.ts.
async function seedStrummingPatterns(): Promise<void> {
  const existingNames = new Set(
    (await prisma.strummingPattern.findMany({ select: { name: true } })).map((p) => p.name),
  )

  let total = 0
  for (const [ts, sub] of STRUMMING_COMBOS) {
    const patterns = buildStrummingPatterns(ts, sub, 1).filter((p) => !existingNames.has(p.name))
    if (patterns.length === 0) continue
    await prisma.strummingPattern.createMany({
      data: patterns.map((p) => ({ ...p, source: 'seed' })),
    })
    total += patterns.length
  }
  console.log(
    total > 0
      ? `✓ ${total} strumming patterns created (representative sample)`
      : '✓ Strumming patterns already seeded — skipping',
  )
}

// ─── Scales library (Scale + ScaleFingering) ──────────────────────────────────

type ScaleLibraryIds = {
  cMajorId: string | null
  aPentatonicaId: string | null
  cMajorFingering1Id: string | null
  aPentatonicaFingering1Id: string | null
}

// Per-scale (root + scaleType) — a scale that already exists is left
// completely untouched (its id and its first fingering's id are just
// looked up), only a genuinely missing scale gets created.
async function seedScalesLibrary(): Promise<ScaleLibraryIds> {
  const mayorType = await prisma.scaleType.findFirst({ where: { name: 'Mayor' } })
  const pentatonicaMenorType = await prisma.scaleType.findFirst({
    where: { name: 'Pentatónica menor' },
  })
  if (!mayorType || !pentatonicaMenorType) {
    console.log('⚠ ScaleTypes not found — skipping scales library seed')
    return {
      cMajorId: null,
      aPentatonicaId: null,
      cMajorFingering1Id: null,
      aPentatonicaFingering1Id: null,
    }
  }

  let scalesCreated = 0

  // C Mayor — posición 1 (posición abierta, trastes 0–3)
  // Notes: C D E F G A B  |  intervals [0,2,4,5,7,9,11]
  // EADGBE tuning: string1=high e, string6=low E
  let cMajor = await prisma.scale.findUnique({
    where: { root_scaleTypeId: { root: 'C', scaleTypeId: mayorType.id } },
    include: { fingerings: { take: 1, orderBy: { order: 'asc' } } },
  })
  let cMajorFingeringId = cMajor?.fingerings[0]?.id ?? null
  if (!cMajor) {
    const created = await prisma.scale.create({
      data: { root: 'C', scaleTypeId: mayorType.id, source: 'seed' },
    })
    const fingering = await prisma.scaleFingering.create({
      data: {
        scaleId: created.id,
        label: 'Posición 1 (pos. abierta)',
        order: 1,
        startFret: 0,
        fretSpan: 4,
        source: 'seed',
        positions: [
          { string: 6, fret: 1, isRoot: false }, // F
          { string: 6, fret: 3, isRoot: false }, // G
          { string: 5, fret: 0, isRoot: false }, // A
          { string: 5, fret: 2, isRoot: false }, // B
          { string: 5, fret: 3, isRoot: true }, //  C ←root
          { string: 4, fret: 0, isRoot: false }, // D
          { string: 4, fret: 2, isRoot: false }, // E
          { string: 4, fret: 3, isRoot: false }, // F
          { string: 3, fret: 0, isRoot: false }, // G
          { string: 3, fret: 2, isRoot: false }, // A
          { string: 2, fret: 0, isRoot: false }, // B
          { string: 2, fret: 1, isRoot: true }, //  C ←root
          { string: 2, fret: 3, isRoot: false }, // D
          { string: 1, fret: 0, isRoot: false }, // E
          { string: 1, fret: 1, isRoot: false }, // F
          { string: 1, fret: 3, isRoot: false }, // G
        ],
      },
    })
    cMajor = { ...created, fingerings: [] }
    cMajorFingeringId = fingering.id
    scalesCreated++
  }

  // La Pentatónica menor — posición 1 (trastes 5–8)
  // Notes: A C D E G  |  intervals [0,3,5,7,10]
  let aPenta = await prisma.scale.findUnique({
    where: { root_scaleTypeId: { root: 'A', scaleTypeId: pentatonicaMenorType.id } },
    include: { fingerings: { take: 1, orderBy: { order: 'asc' } } },
  })
  let aPentaFingeringId = aPenta?.fingerings[0]?.id ?? null
  if (!aPenta) {
    const created = await prisma.scale.create({
      data: { root: 'A', scaleTypeId: pentatonicaMenorType.id, source: 'seed' },
    })
    const fingering = await prisma.scaleFingering.create({
      data: {
        scaleId: created.id,
        label: 'Posición 1 (trastes 5-8)',
        order: 1,
        startFret: 5,
        fretSpan: 4,
        source: 'seed',
        positions: [
          { string: 6, fret: 5, isRoot: true }, //  A ←root
          { string: 6, fret: 8, isRoot: false }, // C
          { string: 5, fret: 5, isRoot: false }, // D
          { string: 5, fret: 7, isRoot: false }, // E
          { string: 4, fret: 5, isRoot: false }, // G
          { string: 4, fret: 7, isRoot: true }, //  A ←root
          { string: 3, fret: 5, isRoot: false }, // C
          { string: 3, fret: 7, isRoot: false }, // D
          { string: 2, fret: 5, isRoot: false }, // E
          { string: 2, fret: 8, isRoot: false }, // G
          { string: 1, fret: 5, isRoot: true }, //  A ←root
          { string: 1, fret: 8, isRoot: false }, // C
        ],
      },
    })
    aPenta = { ...created, fingerings: [] }
    aPentaFingeringId = fingering.id
    scalesCreated++
  }

  console.log(
    scalesCreated > 0
      ? `✓ ${scalesCreated} scale(s) + fingering(s) created`
      : '✓ Scales library already seeded — skipping',
  )
  return {
    cMajorId: cMajor.id,
    aPentatonicaId: aPenta.id,
    cMajorFingering1Id: cMajorFingeringId,
    aPentatonicaFingering1Id: aPentaFingeringId,
  }
}

// ─── ScaleTypes ────────────────────────────────────────────────────────────────

const scaleTypeDefs = [
  { name: 'Mayor', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Menor natural', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Menor armónica', intervals: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'Menor melódica', intervals: [0, 2, 3, 5, 7, 9, 11] },
  { name: 'Pentatónica mayor', intervals: [0, 2, 4, 7, 9] },
  { name: 'Pentatónica menor', intervals: [0, 3, 5, 7, 10] },
  { name: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
  { name: 'Dórico', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Frigio', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'Frigia española', intervals: [0, 1, 4, 5, 7, 8, 10] },
  { name: 'Lidio', intervals: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'Mixolidio', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Locrio', intervals: [0, 1, 3, 5, 6, 8, 10] },
  { name: 'Cromática', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { name: 'Tonos enteros', intervals: [0, 2, 4, 6, 8, 10] },
  { name: 'Árabe', intervals: [0, 1, 4, 5, 7, 8, 11] },
  { name: 'Menor húngara', intervals: [0, 2, 3, 6, 7, 8, 11] },
]

// Per-item by name (name has a @unique constraint).
async function seedScaleTypes(): Promise<void> {
  const existingNames = new Set(
    (await prisma.scaleType.findMany({ select: { name: true } })).map((t) => t.name),
  )
  let created = 0
  for (const def of scaleTypeDefs) {
    if (existingNames.has(def.name)) continue
    await prisma.scaleType.create({
      data: { name: def.name, intervals: def.intervals, source: 'seed' },
    })
    created++
  }
  console.log(
    created > 0 ? `✓ ${created} scale type(s) created` : '✓ ScaleTypes already seeded — skipping',
  )
}

// ─── Checklist templates ───────────────────────────────────────────────────────

const checklistTemplateDefs = [
  {
    name: 'Ejecución limpia',
    description: null,
    tags: ['técnica'],
    items: ['Todas las notas suenan claras sin buzz'],
  },
  {
    name: 'Postura básica',
    description: null,
    tags: ['postura'],
    items: [
      'Espalda recta y hombros relajados',
      'Muñeca de mano izquierda alineada con el antebrazo',
    ],
  },
  {
    name: 'Control de tempo',
    description: null,
    tags: ['técnica', 'velocidad'],
    items: [
      'Ritmo constante con metrónomo',
      'Sin acelerones en los pasajes difíciles',
      'Tempo objetivo mantenido durante todo el ejercicio',
    ],
  },
  {
    name: 'Revisión de acorde',
    description: null,
    tags: ['acordes', 'técnica'],
    items: [
      'Las 6 cuerdas suenan sin buzz',
      'Cambio fluido desde el acorde anterior',
      'Primer dedo bien apoyado',
      'Muñeca baja para facilitar el arco de dedos',
    ],
  },
  {
    name: 'Criterios de pieza completa',
    description: 'Para usar al final de una sesión de trabajo sobre repertorio.',
    tags: ['repertorio', 'interpretación'],
    items: [
      'Notas correctas en todo el pasaje',
      'Dinámica expresiva aplicada',
      'Fraseo musical coherente',
      'Tempo estable de principio a fin',
      'Sin detenciones involuntarias',
    ],
  },
]

// Per-item by name.
async function seedChecklistTemplates(): Promise<void> {
  const existingNames = new Set(
    (await prisma.checklistTemplate.findMany({ select: { name: true } })).map((t) => t.name),
  )
  const missing = checklistTemplateDefs.filter((def) => !existingNames.has(def.name))
  if (missing.length === 0) {
    console.log('✓ ChecklistTemplates already seeded — skipping')
    return
  }
  await prisma.checklistTemplate.createMany({
    data: missing.map((def) => ({ ...def, source: 'seed' })),
  })
  console.log(`✓ ${missing.length} checklist template(s) created`)
}

// ─── Practice templates ────────────────────────────────────────────────────────

// Per-item by name.
async function seedPracticeTemplates(): Promise<void> {
  const cats = await prisma.category.findMany({
    where: {
      name: {
        in: [
          'Técnica',
          'Escalas y arpegios',
          'Acordes',
          'Rasgueo',
          'Fingerstyle',
          'Repertorio',
          'Teoría y lectura',
          'Mano derecha',
          'Mano izquierda',
          'Coordinación',
          'Acordes abiertos',
          'Cejillas',
          'Arpegios',
          'Pentatónica',
        ],
      },
    },
    select: { id: true, name: true },
  })

  if (cats.length === 0) {
    console.log('⚠ No categories found — skipping practice templates (seed domain data first)')
    return
  }

  const catId = Object.fromEntries(cats.map((c) => [c.name, c.id])) as Record<string, string>

  type BlockDef = {
    categoryName: string
    durationPercent: number
    minExercises: number
    maxExercises: number
  }
  type TemplateDef = {
    name: string
    totalDurationMinutes: number
    restDurationSeconds: number
    longRestEveryNExercises?: number
    blocks: BlockDef[]
  }

  const templateDefs: TemplateDef[] = [
    // ── 15 min — 2 bloques ────────────────────────────────────────────────
    {
      name: 'Calentamiento técnico (15 min)',
      totalDurationMinutes: 15,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 60, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Mano derecha', durationPercent: 40, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Repaso de acordes (15 min)',
      totalDurationMinutes: 15,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Acordes', durationPercent: 55, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Rasgueo', durationPercent: 45, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Técnica de mano derecha (15 min)',
      totalDurationMinutes: 15,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Mano derecha', durationPercent: 60, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Fingerstyle', durationPercent: 40, minExercises: 1, maxExercises: 1 },
      ],
    },
    // ── 30 min — 4 bloques ────────────────────────────────────────────────
    {
      name: 'Técnica completa (30 min)',
      totalDurationMinutes: 30,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 30, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Mano derecha', durationPercent: 30, minExercises: 2, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 20,
          minExercises: 1,
          maxExercises: 2,
        },
        { categoryName: 'Coordinación', durationPercent: 20, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Acordes y armonía (30 min)',
      totalDurationMinutes: 30,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Acordes abiertos', durationPercent: 25, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Cejillas', durationPercent: 25, minExercises: 1, maxExercises: 1 },
        { categoryName: 'Rasgueo', durationPercent: 25, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Teoría y lectura', durationPercent: 25, minExercises: 1, maxExercises: 2 },
      ],
    },
    {
      name: 'Sesión equilibrada (30 min)',
      totalDurationMinutes: 30,
      restDurationSeconds: 60,
      blocks: [
        { categoryName: 'Técnica', durationPercent: 30, minExercises: 2, maxExercises: 3 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 25,
          minExercises: 1,
          maxExercises: 2,
        },
        { categoryName: 'Acordes', durationPercent: 25, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Repertorio', durationPercent: 20, minExercises: 1, maxExercises: 1 },
      ],
    },
    // ── 45 min — 6 bloques — con descanso largo cada 3 ejercicios ─────────
    {
      name: 'Técnica avanzada (45 min)',
      totalDurationMinutes: 45,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 20, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Mano derecha', durationPercent: 20, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Coordinación', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 20,
          minExercises: 2,
          maxExercises: 3,
        },
        { categoryName: 'Técnica', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Teoría y lectura', durationPercent: 10, minExercises: 1, maxExercises: 2 },
      ],
    },
    {
      name: 'Estilos y ritmo (45 min)',
      totalDurationMinutes: 45,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Técnica', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 15,
          minExercises: 1,
          maxExercises: 2,
        },
        { categoryName: 'Acordes', durationPercent: 20, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Rasgueo', durationPercent: 20, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Fingerstyle', durationPercent: 20, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Repertorio', durationPercent: 10, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Sesión equilibrada media (45 min)',
      totalDurationMinutes: 45,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 20, minExercises: 2, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 20,
          minExercises: 2,
          maxExercises: 3,
        },
        { categoryName: 'Acordes', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Rasgueo', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Coordinación', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Repertorio', durationPercent: 15, minExercises: 1, maxExercises: 1 },
      ],
    },
    // ── 60 min — 8 bloques — con descanso largo cada 3 ejercicios ─────────
    {
      name: 'Sesión completa (60 min)',
      totalDurationMinutes: 60,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 15, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Mano derecha', durationPercent: 15, minExercises: 2, maxExercises: 2 },
        { categoryName: 'Coordinación', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 15,
          minExercises: 2,
          maxExercises: 3,
        },
        { categoryName: 'Acordes', durationPercent: 15, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Rasgueo', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Fingerstyle', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Repertorio', durationPercent: 10, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Técnica profunda (60 min)',
      totalDurationMinutes: 60,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Mano izquierda', durationPercent: 20, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Mano derecha', durationPercent: 20, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Coordinación', durationPercent: 15, minExercises: 1, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 15,
          minExercises: 2,
          maxExercises: 3,
        },
        { categoryName: 'Arpegios', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Técnica', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Teoría y lectura', durationPercent: 5, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Pentatónica', durationPercent: 5, minExercises: 1, maxExercises: 1 },
      ],
    },
    {
      name: 'Repertorio y estilos (60 min)',
      totalDurationMinutes: 60,
      restDurationSeconds: 60,
      longRestEveryNExercises: 3,
      blocks: [
        { categoryName: 'Técnica', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        {
          categoryName: 'Escalas y arpegios',
          durationPercent: 10,
          minExercises: 1,
          maxExercises: 2,
        },
        { categoryName: 'Acordes', durationPercent: 15, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Rasgueo', durationPercent: 15, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Fingerstyle', durationPercent: 20, minExercises: 2, maxExercises: 3 },
        { categoryName: 'Coordinación', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Teoría y lectura', durationPercent: 10, minExercises: 1, maxExercises: 2 },
        { categoryName: 'Repertorio', durationPercent: 10, minExercises: 1, maxExercises: 1 },
      ],
    },
  ]

  const existingNames = new Set(
    (await prisma.practiceTemplate.findMany({ select: { name: true } })).map((t) => t.name),
  )
  let created = 0
  for (const t of templateDefs) {
    if (existingNames.has(t.name)) continue
    await prisma.practiceTemplate.create({
      data: {
        name: t.name,
        totalDurationMinutes: t.totalDurationMinutes,
        restBetweenExercises: true,
        restDurationSeconds: t.restDurationSeconds,
        longRestEveryNExercises: t.longRestEveryNExercises ?? null,
        source: 'seed',
        blocks: {
          create: t.blocks.map((b, i) => ({
            categoryId: catId[b.categoryName],
            durationPercent: b.durationPercent,
            minExercises: b.minExercises,
            maxExercises: b.maxExercises,
            order: i + 1,
          })),
        },
      },
    })
    created++
  }

  console.log(
    created > 0
      ? `✓ ${created} practice template(s) created`
      : '✓ Practice templates already seeded — skipping',
  )
}

async function ensureOneOfEachTemplateUsesFixedDurations(): Promise<void> {
  const pinnedIds: string[] = []
  for (const type of ONE_OF_EACH_TYPES) {
    const ex = await findOneOfEachPinCandidate(type)
    if (ex) pinnedIds.push(ex.id)
  }
  if (pinnedIds.length === 0) return

  const totalDurationSeconds = 60 * 60
  const baseBlockDurationSeconds = Math.floor(totalDurationSeconds / pinnedIds.length)
  const durationRemainderSeconds =
    totalDurationSeconds - baseBlockDurationSeconds * pinnedIds.length
  const blockCreates = pinnedIds.map((exerciseId, i) => ({
    mode: 'pinned',
    exerciseId,
    durationMode: 'fixed',
    durationPercent: null,
    durationSeconds: baseBlockDurationSeconds + (i < durationRemainderSeconds ? 1 : 0),
    minExercises: 1,
    maxExercises: 1,
    inheritSubcategories: false,
    order: i + 1,
  }))

  const existing = await prisma.practiceTemplate.findFirst({
    where: { name: 'Un ejercicio de cada' },
    select: { id: true, blocks: { select: { durationMode: true, exerciseId: true } } },
  })

  if (!existing) {
    await prisma.practiceTemplate.create({
      data: {
        name: 'Un ejercicio de cada',
        totalDurationMinutes: 60,
        restBetweenExercises: true,
        restDurationSeconds: 30,
        source: 'seed',
        blocks: { create: blockCreates },
      },
    })
    console.log(`✓ template "Un ejercicio de cada" (${pinnedIds.length} fixed pinned blocks)`)
    return
  }

  // Already correct — every block is fixed-duration and pins the same set of
  // exercises — nothing to repair. Avoids deleting/recreating these rows on
  // every single seed run once they're already right (ADR-0065).
  const alreadyFixed =
    existing.blocks.length === pinnedIds.length &&
    existing.blocks.every((b) => b.durationMode === 'fixed') &&
    new Set(existing.blocks.map((b) => b.exerciseId)).size === new Set(pinnedIds).size &&
    existing.blocks.every((b) => b.exerciseId && pinnedIds.includes(b.exerciseId))
  if (alreadyFixed) return

  await prisma.$transaction([
    prisma.block.deleteMany({ where: { templateId: existing.id } }),
    prisma.practiceTemplate.update({
      where: { id: existing.id },
      data: {
        totalDurationMinutes: 60,
        restBetweenExercises: true,
        restDurationSeconds: 30,
        blocks: { create: blockCreates },
      },
    }),
  ])
  console.log(`✓ template "Un ejercicio de cada" updated to fixed block durations`)
}

// Walks up an Exercise's tagged Categories' parent chain looking for
// rootCategoryName — true whether the exercise is tagged directly on the
// root or on a descendant subcategory (issue #470's "directly or via
// subcategory" requirement).
async function exerciseBelongsToRootCategory(
  exerciseId: string,
  rootCategoryName: string,
): Promise<boolean> {
  const ex = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    include: { categories: { include: { category: true } } },
  })
  if (!ex) return false

  for (const ec of ex.categories) {
    let current: { id: string; name: string; parentId: string | null } | null = ec.category
    while (current) {
      if (current.name === rootCategoryName) return true
      if (!current.parentId) break
      current = await prisma.category.findUnique({
        where: { id: current.parentId },
        select: { id: true, name: true, parentId: true },
      })
    }
  }
  return false
}

// One PINNED block per root Category (issue #470), each pinning a specific
// curated Exercise. Every pick is verified against the live category tree
// via exerciseBelongsToRootCategory() rather than just trusted — a pick
// that no longer belongs to its target root (e.g. after a future edit)
// fails loudly here instead of silently shipping a mismatched template.
const ROOT_CATEGORY_SHOWCASE_PICKS: Array<[rootCategoryName: string, exerciseName: string]> = [
  ['Técnica', 'Ligados ascendentes y descendentes'],
  ['Escalas y arpegios', 'Escala Do Mayor — posición 1'],
  ['Acordes', 'Progresión I-IV-V-I en mayor'],
  ['Rasgueo', 'Rasgueo básico D-DU-UDU'],
  ['Fingerstyle', 'Patrón fingerstyle p-i-m-a básico'],
  ['Repertorio', 'Repertorio — pieza de ejemplo'],
  ['Teoría y lectura', 'Notas naturales en todo el mástil (0–12)'],
]
const CATEGORY_SHOWCASE_TEMPLATE_NAME = 'Un ejercicio de cada categoría'

async function seedCategoryShowcaseTemplate(): Promise<void> {
  const existing = await prisma.practiceTemplate.findFirst({
    where: { name: CATEGORY_SHOWCASE_TEMPLATE_NAME },
  })
  if (existing) {
    console.log('✓ Category showcase template already seeded — skipping')
    return
  }

  const pinnedIds: string[] = []
  for (const [rootCategoryName, exerciseName] of ROOT_CATEGORY_SHOWCASE_PICKS) {
    const ex = await prisma.exercise.findFirst({
      where: { name: exerciseName },
      select: { id: true },
    })
    if (!ex) {
      console.log(`⚠ Exercise "${exerciseName}" not found — skipping category showcase template`)
      return
    }
    if (!(await exerciseBelongsToRootCategory(ex.id, rootCategoryName))) {
      console.log(
        `⚠ Exercise "${exerciseName}" no longer belongs to category "${rootCategoryName}" — skipping category showcase template`,
      )
      return
    }
    pinnedIds.push(ex.id)
  }

  const totalDurationSeconds = 45 * 60
  const baseBlockDurationSeconds = Math.floor(totalDurationSeconds / pinnedIds.length)
  const durationRemainderSeconds =
    totalDurationSeconds - baseBlockDurationSeconds * pinnedIds.length
  await prisma.practiceTemplate.create({
    data: {
      name: CATEGORY_SHOWCASE_TEMPLATE_NAME,
      totalDurationMinutes: 45,
      restBetweenExercises: true,
      restDurationSeconds: 30,
      source: 'seed',
      blocks: {
        create: pinnedIds.map((exerciseId, i) => ({
          mode: 'pinned',
          exerciseId,
          durationMode: 'fixed',
          durationPercent: null,
          durationSeconds: baseBlockDurationSeconds + (i < durationRemainderSeconds ? 1 : 0),
          minExercises: 1,
          maxExercises: 1,
          inheritSubcategories: false,
          order: i + 1,
        })),
      },
    },
  })
  console.log(`✓ template "${CATEGORY_SHOWCASE_TEMPLATE_NAME}" (${pinnedIds.length} pinned blocks)`)
}

// ─── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  // 1. Catalog values (always idempotent)
  await prisma.catalogValue.createMany({ data: catalogValues, skipDuplicates: true })
  console.log(`✓ ${catalogValues.length} catalog values`)

  // ScaleTypes (always idempotent — has own guard)
  await seedScaleTypes()

  // Scales library (always idempotent — has own guard; must run after ScaleTypes)
  const scaleIds = await seedScalesLibrary()

  // Ensure seed chords exist; update root/quality from the current chord name (handles renames)
  for (const chord of chordDefs) {
    const existing = await prisma.chord.findUnique({
      where: { id: chord.id },
      select: { name: true },
    })
    if (!existing) {
      await prisma.chord.create({ data: { ...chord, source: 'seed' } })
    } else {
      const derived = parseChordRootAndQuality(existing.name)
      await prisma.chord.update({ where: { id: chord.id }, data: derived })
    }
  }
  // Backfill any chord (user-created) with null root/quality
  const nullChords = await prisma.chord.findMany({
    where: { OR: [{ root: null }, { quality: null }] },
    select: { id: true, name: true },
  })
  for (const c of nullChords) {
    await prisma.chord.update({ where: { id: c.id }, data: parseChordRootAndQuality(c.name) })
  }
  console.log(`✓ ${chordDefs.length} seed chords + ${nullChords.length} user chords backfilled`)

  // CAGED shapes on the common major/minor chords (always idempotent — has
  // own per-chord/per-shape guard; must run after seed chords)
  await seedCagedShapes()

  // Generic chord fingerings from chords-db (always idempotent — has own
  // per-chord guard; must run after seed chords, outside the alreadySeeded
  // guard below so it also backfills onto an already-seeded instance — see
  // ADR-0056, this used to be gated behind alreadySeeded and never ran there)
  await seedFingerings()

  // Strumming patterns (always idempotent — has own guard)
  await seedStrummingPatterns()

  // Metronome presets (always idempotent — has own guard)
  await seedMetronomePresets()

  // Checklist templates (always idempotent — has own guard)
  await seedChecklistTemplates()

  // Practice templates (always idempotent — has own guard; must run after domain data)
  await seedPracticeTemplates()

  // 2. Categories: roots first, then children — per item by name, so a
  // category already present (created by an earlier run, or by the user
  // under the same name) is left untouched and just contributes its id.
  const existingCategories = await prisma.category.findMany({ select: { id: true, name: true } })
  const categoryIdByName = new Map(existingCategories.map((c) => [c.name, c.id]))
  const idByKey: Record<string, string> = {}
  let categoriesCreated = 0

  for (const cat of categoryDefs.filter((c) => !c.parentKey)) {
    const existingId = categoryIdByName.get(cat.name)
    if (existingId) {
      idByKey[cat.key] = existingId
      continue
    }
    const created = await prisma.category.create({
      data: { name: cat.name, type: cat.type, source: 'seed' },
    })
    idByKey[cat.key] = created.id
    categoriesCreated++
  }
  for (const cat of categoryDefs.filter((c) => !!c.parentKey)) {
    const existingId = categoryIdByName.get(cat.name)
    if (existingId) {
      idByKey[cat.key] = existingId
      continue
    }
    const created = await prisma.category.create({
      data: { name: cat.name, type: cat.type, parentId: idByKey[cat.parentKey!], source: 'seed' },
    })
    idByKey[cat.key] = created.id
    categoriesCreated++
  }
  console.log(
    categoriesCreated > 0
      ? `✓ ${categoriesCreated} categories created`
      : '✓ Categories already seeded',
  )

  // 3. FretboardDrill library entities — per item by name.
  const existingDrills = await prisma.fretboardDrill.findMany({ select: { id: true, name: true } })
  const drillIdByName = new Map(existingDrills.map((d) => [d.name, d.id]))
  const drillIdByKey: Record<string, string> = {}
  let drillsCreated = 0
  for (const drill of fretboardDrillDefs) {
    const existingId = drillIdByName.get(drill.name)
    if (existingId) {
      drillIdByKey[drill.key] = existingId
      continue
    }
    const created = await prisma.fretboardDrill.create({
      data: {
        name: drill.name,
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        strings: drill.strings,
        allowedNotes: drill.allowedNotes,
        noteCount: drill.noteCount,
        timer: drill.timer,
        answerMode: drill.answerMode,
        onWrongAnswer: drill.onWrongAnswer,
        source: 'seed',
      },
    })
    drillIdByKey[drill.key] = created.id
    drillsCreated++
  }
  console.log(
    drillsCreated > 0
      ? `✓ ${drillsCreated} fretboard drills created`
      : '✓ Fretboard drills already seeded',
  )

  // 3b. SweepDrill library entities — per item by name.
  const existingSweepDrills = await prisma.sweepDrill.findMany({ select: { id: true, name: true } })
  const sweepDrillIdByName = new Map(existingSweepDrills.map((d) => [d.name, d.id]))
  const sweepDrillIdByKey: Record<string, string> = {}
  let sweepDrillsCreated = 0
  for (const drill of sweepDrillDefs) {
    const existingId = sweepDrillIdByName.get(drill.name)
    if (existingId) {
      sweepDrillIdByKey[drill.key] = existingId
      continue
    }
    const created = await prisma.sweepDrill.create({
      data: {
        name: drill.name,
        allowedNotes: drill.allowedNotes,
        strings: drill.strings,
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        timer: drill.timer,
        noteCount: drill.noteCount,
        source: 'seed',
      },
    })
    sweepDrillIdByKey[drill.key] = created.id
    sweepDrillsCreated++
  }
  console.log(
    sweepDrillsCreated > 0
      ? `✓ ${sweepDrillsCreated} sweep drills created`
      : '✓ Sweep drills already seeded',
  )

  // 3c. SpiderwalkDrill library entities — per item by name.
  const existingSpiderwalkDrills = await prisma.spiderwalkDrill.findMany({
    select: { id: true, name: true },
  })
  const spiderwalkDrillIdByName = new Map(existingSpiderwalkDrills.map((d) => [d.name, d.id]))
  const spiderwalkDrillIdByKey: Record<string, string> = {}
  let spiderwalkDrillsCreated = 0
  for (const drill of spiderwalkDrillDefs) {
    const existingId = spiderwalkDrillIdByName.get(drill.name)
    if (existingId) {
      spiderwalkDrillIdByKey[drill.key] = existingId
      continue
    }
    const created = await prisma.spiderwalkDrill.create({
      data: { name: drill.name, steps: drill.steps, source: 'seed' },
    })
    spiderwalkDrillIdByKey[drill.key] = created.id
    spiderwalkDrillsCreated++
  }
  console.log(
    spiderwalkDrillsCreated > 0
      ? `✓ ${spiderwalkDrillsCreated} spiderwalk drills created`
      : '✓ Spiderwalk drills already seeded',
  )

  // 3c-bis. TriadShape — the 48 canonical movable fingerings (4 qualities ×
  // 4 string sets × 3 inversions, ADR-0070/issue #507), keyed by that triple
  // rather than by name (TriadShape has no name field — the combination
  // itself is the identity, enforced by a DB unique constraint).
  const existingTriadShapes = await prisma.triadShape.findMany({
    select: { quality: true, stringSet: true, inversion: true },
  })
  const existingTriadShapeKeys = new Set(
    existingTriadShapes.map((s) => `${s.quality}|${s.stringSet}|${s.inversion}`),
  )
  let triadShapesCreated = 0
  for (const quality of TRIAD_QUALITIES) {
    for (const stringSet of TRIAD_STRING_SETS) {
      for (const inversion of TRIAD_INVERSIONS) {
        const key = `${quality}|${stringSet}|${inversion}`
        if (existingTriadShapeKeys.has(key)) continue
        const notes = computeCanonicalTriadShapeNotes(quality, stringSet, inversion)
        await prisma.triadShape.create({
          data: { quality, stringSet, inversion, notes, source: 'seed' },
        })
        triadShapesCreated++
      }
    }
  }
  console.log(
    triadShapesCreated > 0
      ? `✓ ${triadShapesCreated} triad shapes created`
      : '✓ Triad shapes already seeded',
  )

  // 3d. DegreesDrill library entity (referenced by degree_changes exercises) — per item by name.
  const degreesDrillName = 'Grados de Do mayor — I IV V'
  let seedDegreesDrillId: string | null = null
  if (scaleIds.cMajorId) {
    const existingDegreesDrill = await prisma.degreesDrill.findFirst({
      where: { name: degreesDrillName },
      select: { id: true },
    })
    if (existingDegreesDrill) {
      seedDegreesDrillId = existingDegreesDrill.id
    } else {
      const degreesDrill = await prisma.degreesDrill.create({
        data: {
          name: degreesDrillName,
          scaleId: scaleIds.cMajorId,
          selectedDegrees: [0, 3, 4],
          sequenceLength: 8,
          advanceMode: 'bpm',
          beatsPerChord: 4,
          source: 'seed',
        },
      })
      seedDegreesDrillId = degreesDrill.id
      console.log('✓ 1 degrees drill created')
    }
  }

  // 4. Exercises — per item by name.
  // chord_progression exercises reference a StrummingPattern (patterns are
  // seeded above). Without a real ref the renderer/execution show no rhythm.
  const seedStrummingPattern = await prisma.strummingPattern.findFirst()
  const existingExerciseNames = new Set(
    (await prisma.exercise.findMany({ select: { name: true } })).map((e) => e.name),
  )
  let exercisesCreated = 0
  for (const ex of exerciseDefs) {
    if (existingExerciseNames.has(ex.name)) continue
    const categoryIds = ex.categoryKeys.map((k) => idByKey[k]).filter(Boolean)
    const exType = ex.type ?? 'free'
    if (exType === 'degree_changes' && !seedDegreesDrillId) continue
    let payload: object = { version: 1 }
    if (exType === 'strumming' && ex.strummingPayload) payload = ex.strummingPayload
    else if (exType === 'fretboard_notes' && ex.fretboardDrillKey) {
      payload = { version: 1, fretboardDrillId: drillIdByKey[ex.fretboardDrillKey] }
    } else if (exType === 'chord_changes' && ex.chordChangesPayload) {
      payload = ex.chordChangesPayload
    } else if (exType === 'chord_progression' && ex.chordProgressionPayload) {
      payload = {
        ...ex.chordProgressionPayload,
        strummingPatternRef: seedStrummingPattern?.id ?? null,
      }
    } else if (exType === 'fretboard_sweep' && ex.sweepDrillKey) {
      payload = { version: 1, sweepDrillId: sweepDrillIdByKey[ex.sweepDrillKey] }
    } else if (exType === 'spiderwalk' && ex.spiderwalkDrillKey) {
      payload = { version: 1, spiderwalkDrillId: spiderwalkDrillIdByKey[ex.spiderwalkDrillKey] }
    } else if (exType === 'degree_changes' && seedDegreesDrillId) {
      payload = { version: 1, degreesDrillId: seedDegreesDrillId }
    }
    const successCriteria = buildSeedSuccessCriteria(ex)
    await prisma.exercise.create({
      data: {
        name: ex.name,
        difficulty: ex.difficulty,
        bpm: ex.bpm ?? null,
        physicalIntensity: ex.physicalIntensity ?? 3,
        isWarmup: ex.isWarmup ?? false,
        instructions: ex.instructions ?? defaultExerciseInstructions({ ...ex, type: exType }),
        successCriteria,
        type: exType,
        payload,
        source: 'seed',
        categories: { create: categoryIds.map((categoryId) => ({ categoryId })) },
      },
    })
    exercisesCreated++
  }
  console.log(
    exercisesCreated > 0 ? `✓ ${exercisesCreated} exercises created` : '✓ Exercises already seeded',
  )

  // 4b. Scales exercises (need dynamic scale IDs from seedScalesLibrary) — per item by name.
  const scaleCategoryId = idByKey['escala_mayor']
  const pentatonicaCategoryId = idByKey['pentatonica']
  if (
    scaleIds.cMajorId &&
    scaleCategoryId &&
    !existingExerciseNames.has('Escala Do Mayor — posición 1')
  ) {
    await prisma.exercise.create({
      data: {
        name: 'Escala Do Mayor — posición 1',
        difficulty: 2,
        bpm: 80,
        physicalIntensity: 2,
        isWarmup: false,
        successCriteria: {
          version: 1,
          type: 'repetitions',
          count: 3,
        },
        instructions: defaultExerciseInstructions({
          name: 'Escala Do Mayor — posición 1',
          type: 'scales',
          bpm: 80,
        }),
        type: 'scales',
        payload: {
          version: 1,
          scaleId: scaleIds.cMajorId,
          scaleFingerId: scaleIds.cMajorFingering1Id,
          displayMode: 'note',
          direction: 'ascending',
        },
        source: 'seed',
        categories: { create: [{ categoryId: scaleCategoryId }] },
      },
    })
    console.log('✓ 1 scales exercise created (Escala Do Mayor)')
  }
  if (
    scaleIds.aPentatonicaId &&
    pentatonicaCategoryId &&
    !existingExerciseNames.has('Pentatónica La menor — posición 1')
  ) {
    await prisma.exercise.create({
      data: {
        name: 'Pentatónica La menor — posición 1',
        difficulty: 2,
        bpm: 90,
        physicalIntensity: 2,
        isWarmup: false,
        successCriteria: {
          version: 1,
          type: 'bpm_target',
          bpm: 120,
        },
        instructions: defaultExerciseInstructions({
          name: 'Pentatónica La menor — posición 1',
          type: 'scales',
          bpm: 90,
        }),
        type: 'scales',
        payload: {
          version: 1,
          scaleId: scaleIds.aPentatonicaId,
          scaleFingerId: null,
          displayMode: 'note',
          direction: 'both',
        },
        source: 'seed',
        categories: { create: [{ categoryId: pentatonicaCategoryId }] },
      },
    })
    console.log('✓ 1 scales exercise created (Pentatónica La menor)')
  }

  // 4b-bis. Sight reading exercise (needs scale + fingering IDs from seedScalesLibrary).
  if (
    scaleIds.cMajorId &&
    scaleIds.cMajorFingering1Id &&
    scaleCategoryId &&
    !existingExerciseNames.has('Lectura a primera vista — Do mayor pos. 1')
  ) {
    await prisma.exercise.create({
      data: {
        name: 'Lectura a primera vista — Do mayor pos. 1',
        difficulty: 2,
        bpm: 70,
        physicalIntensity: 1,
        isWarmup: false,
        successCriteria: {
          version: 1,
          type: 'consecutive_repetitions',
          count: 4,
        },
        instructions: defaultExerciseInstructions({
          name: 'Lectura a primera vista — Do mayor pos. 1',
          type: 'sight_reading',
          bpm: 70,
        }),
        type: 'sight_reading',
        payload: {
          version: 1,
          scaleId: scaleIds.cMajorId,
          scaleFingerId: scaleIds.cMajorFingering1Id,
          timeSignature: '4/4',
          barCount: 8,
          noteFigures: { half: false, quarter: true, eighth: true, sixteenth: false },
          includeRests: false,
          melodicContour: 'mixed',
          noteRanges: [{ name: 'Posición 1', from: 'C4', to: 'B6' }],
          showPreparationScreen: true,
        },
        source: 'seed',
        categories: { create: [{ categoryId: scaleCategoryId }] },
      },
    })
    console.log('✓ 1 sight reading exercise created')
  }

  // 4b-ter. Repertoire exercise (minimal — completes the set of types).
  const repertoireCategoryId = idByKey['repertorio']
  if (repertoireCategoryId && !existingExerciseNames.has('Repertorio — pieza de ejemplo')) {
    await prisma.exercise.create({
      data: {
        name: 'Repertorio — pieza de ejemplo',
        difficulty: 2,
        physicalIntensity: 2,
        isWarmup: false,
        successCriteria: {
          version: 1,
          type: 'free',
          content: 'Toca la pieza de principio a fin, sin parar',
        },
        instructions: defaultExerciseInstructions({
          name: 'Repertorio — pieza de ejemplo',
          type: 'repertoire',
        }),
        type: 'repertoire',
        payload: { version: 1 },
        source: 'seed',
        categories: { create: [{ categoryId: repertoireCategoryId }] },
      },
    })
    console.log('✓ 1 repertoire exercise created')
  }

  // 4b-quater. Caged exercise (needs chord "g" + its 5 tagged CAGED shapes from seedCagedShapes()).
  await seedCagedExercise()

  // 4b-quater-bis. Looper exercise (needs a real Media Source — writes a
  // generated silent WAV to disk, see seedLooperExercise()).
  await seedLooperExercise()

  // 4b-quater-ter. Guitar Pro exercise (needs a real, parseable .gp file —
  // copies a committed fixture to disk, see seedGuitarProExercise()).
  await seedGuitarProExercise()

  // 4b-quinquies. Validation template: one PINNED block per exercise type, 1
  // exercise each — kept as a single unit gated on the template's own
  // existence (rather than per-block), matching ensureOneOfEachTemplateUsesFixedDurations()'s
  // job of fixing it up on every later run without recreating it from
  // scratch. This is Initial Content — the template itself is small and
  // curated. The calendar-filling daily Practice rows built from it are
  // dev-fixture-scale content and live in dev-fixtures.ts instead (ADR-0065,
  // issue #467) — they intentionally aren't part of this source-tracked,
  // per-item idempotent set, and must never run against Real Use.
  const oneOfEachTemplateExists = await prisma.practiceTemplate.findFirst({
    where: { name: 'Un ejercicio de cada' },
    select: { id: true },
  })
  if (!oneOfEachTemplateExists) {
    const pinnedIds: string[] = []
    for (const t of ONE_OF_EACH_TYPES) {
      const ex = await findOneOfEachPinCandidate(t)
      if (ex) pinnedIds.push(ex.id)
    }
    if (pinnedIds.length > 0) {
      const totalDurationSeconds = 60 * 60
      const baseBlockDurationSeconds = Math.floor(totalDurationSeconds / pinnedIds.length)
      const durationRemainderSeconds =
        totalDurationSeconds - baseBlockDurationSeconds * pinnedIds.length
      await prisma.practiceTemplate.create({
        data: {
          name: 'Un ejercicio de cada',
          totalDurationMinutes: 60,
          restBetweenExercises: true,
          restDurationSeconds: 30,
          source: 'seed',
          blocks: {
            create: pinnedIds.map((exerciseId, i) => ({
              mode: 'pinned',
              exerciseId,
              durationMode: 'fixed',
              durationPercent: null,
              durationSeconds: baseBlockDurationSeconds + (i < durationRemainderSeconds ? 1 : 0),
              minExercises: 1,
              maxExercises: 1,
              inheritSubcategories: false,
              order: i + 1,
            })),
          },
        },
      })
      console.log(`✓ template "Un ejercicio de cada" (${pinnedIds.length} pinned blocks)`)
    }
  } else {
    // Already exists — just make sure its blocks are in fixed-duration mode
    // (repairs older instances created before that was the convention).
    await ensureOneOfEachTemplateUsesFixedDurations()
  }

  // 4b-sexies. Second validation template: one PINNED block per root
  // Category rather than per ExerciseType (issue #470) — pinned mode, not
  // category mode, so the same representative exercises always appear
  // regardless of the Selection Algorithm. Each pick is verified at seed
  // time to actually belong to (or under, via a subcategory) its target
  // root — not just trusted by inspection — so a future change to any of
  // these exercises' categories fails loudly here instead of silently
  // shipping a mismatched template.
  await seedCategoryShowcaseTemplate()

  // 4c. ChordProgression library (examples for the library) — per item by name.
  const chordProgressionLibDefs = [
    {
      name: 'I-IV-V-I en Sol mayor',
      key: 'G',
      chords: [
        { chordId: 'g', fingeringId: null },
        { chordId: 'c', fingeringId: null },
        { chordId: 'd', fingeringId: null },
        { chordId: 'g', fingeringId: null },
      ],
    },
    {
      name: 'La-Fa-Do-Sol (pop en La menor)',
      key: 'Am',
      chords: [
        { chordId: 'am', fingeringId: null },
        { chordId: 'f', fingeringId: null },
        { chordId: 'c', fingeringId: null },
        { chordId: 'g', fingeringId: null },
      ],
    },
  ]
  const existingChordProgressionNames = new Set(
    (await prisma.chordProgression.findMany({ select: { name: true } })).map((c) => c.name),
  )
  let chordProgressionsCreated = 0
  for (const cp of chordProgressionLibDefs) {
    if (existingChordProgressionNames.has(cp.name)) continue
    await prisma.chordProgression.create({
      data: { name: cp.name, key: cp.key, chords: cp.chords, source: 'seed' },
    })
    chordProgressionsCreated++
  }
  console.log(
    chordProgressionsCreated > 0
      ? `✓ ${chordProgressionsCreated} chord progression library entries created`
      : '✓ Chord progression library already seeded',
  )

  // 5. Tips — per item by content (tip text is the natural key, tips have no name field).
  const existingTipContents = new Set(
    (await prisma.tip.findMany({ select: { content: true } })).map((t) => t.content),
  )
  let tipsCreated = 0
  for (const tip of tipDefs) {
    if (existingTipContents.has(tip.content)) continue
    await prisma.tip.create({
      data: { content: tip.content, categoryId: idByKey[tip.categoryKey], source: 'seed' },
    })
    tipsCreated++
  }
  console.log(tipsCreated > 0 ? `✓ ${tipsCreated} tips created` : '✓ Tips already seeded')

  // 5. Practice template — per item by name.
  if (!(await prisma.practiceTemplate.findFirst({ where: { name: 'Rutina base (45 min)' } }))) {
    await prisma.practiceTemplate.create({
      data: {
        name: 'Rutina base (45 min)',
        totalDurationMinutes: 45,
        source: 'seed',
        blocks: {
          create: [
            {
              categoryId: idByKey['mano_izquierda'],
              durationPercent: 30,
              minExercises: 2,
              maxExercises: 3,
              order: 1,
            },
            {
              categoryId: idByKey['mano_derecha'],
              durationPercent: 30,
              minExercises: 2,
              maxExercises: 3,
              order: 2,
            },
            {
              categoryId: idByKey['escalas'],
              durationPercent: 20,
              minExercises: 1,
              maxExercises: 2,
              order: 3,
            },
            {
              categoryId: idByKey['tecnica'],
              durationPercent: 20,
              minExercises: 1,
              maxExercises: 2,
              order: 4,
            },
          ],
        },
      },
    })
    console.log('✓ 1 practice template created (Rutina base)')
  }

  // Curated practice templates — has its own per-item guard.
  await seedPracticeTemplates()

  // 6. Books — per item by title.
  const bookDefs = [
    {
      title: 'Guitarra Clásica: Técnica y Repertorio',
      author: 'Abel Carlevaro',
      publisher: 'Barry Editorial',
      year: 1974,
      notes:
        'Serie de cuadernos de técnica guitarrística. Fundamental para la técnica de mano derecha.',
    },
    {
      title: 'The Guitar Handbook',
      author: 'Ralph Denyer',
      publisher: 'Pan Books',
      year: 1992,
      isbn: '978-0-330-32750-8',
      notes: 'Referencia completa: técnica, teoría, lectura y mantenimiento del instrumento.',
    },
    {
      title: 'Pumping Nylon',
      author: 'Scott Tennant',
      publisher: 'Alfred Publishing',
      year: 1995,
      isbn: '978-0-88284-721-9',
      notes:
        'Ejercicios progresivos de técnica clásica. Muy recomendado para escalas, arpegios y ligados.',
    },
    {
      title: 'Chord Chemistry',
      author: 'Ted Greene',
      publisher: 'Alfred Publishing',
      year: 1971,
      notes:
        'Enciclopedia de voicings y acordes para guitarra. Referencia avanzada de armonía aplicada.',
    },
    {
      title: 'Guitar Aerobics',
      author: 'Troy Nelson',
      publisher: 'Hal Leonard',
      year: 2007,
      isbn: '978-1-4234-1171-8',
      notes: 'Un ejercicio diario para cada día del año. Cubre técnicas de múltiples estilos.',
    },
  ]

  const existingBookTitles = new Set(
    (await prisma.book.findMany({ select: { title: true } })).map((b) => b.title),
  )
  let booksCreated = 0
  for (const book of bookDefs) {
    if (existingBookTitles.has(book.title)) continue
    await prisma.book.create({ data: { ...book, source: 'seed' } })
    booksCreated++
  }
  console.log(booksCreated > 0 ? `✓ ${booksCreated} books created` : '✓ Books already seeded')

  // Backfills/repair passes — each has its own per-row guard already, safe
  // to always run regardless of what was created above.
  await backfillSeedExerciseExecutionFields()
  // Needs the chord_changes exercises above; seedFingerings() (run earlier,
  // before any of this) may have just backfilled real fingerings for chords
  // that previously had none (ADR-0056).
  await pinChordChangesFingerings()
}

// Pin a real ChordFingering to each chord in chord_changes exercises so the
// screen renderer and execution show fretboard diagrams. Runs as a post-pass
// because chord fingerings are seeded after the exercises (seedFingerings).
// Also repairs dangling references (fingeringId set but pointing at a row
// that no longer exists, e.g. from an earlier `prisma migrate reset` that
// regenerated ids) — not just null ones. Found while fixing ADR-0056's
// fingering guard: every chord_changes ref on this dev instance was already
// non-null but dangling, so the original null-only check was silently a
// permanent no-op.
async function pinChordChangesFingerings(): Promise<void> {
  const exercises = await prisma.exercise.findMany({ where: { type: 'chord_changes' } })
  let updated = 0
  for (const ex of exercises) {
    const payload = ex.payload as unknown as {
      chords?: { chordId: string; fingeringId: string | null }[]
    } | null
    if (!payload?.chords?.length) continue
    let changed = false
    for (const ref of payload.chords) {
      if (ref.fingeringId) {
        const stillExists = await prisma.chordFingering.findUnique({
          where: { id: ref.fingeringId },
        })
        if (stillExists) continue
      }
      // Prefer a generic (non-CAGED) fingering as the default chord_changes
      // display — CAGED shapes are specific, sometimes advanced voicings
      // (e.g. a barre at fret 10), not the best default for a chord-changes
      // drill. Falls back to any fingering if a chord somehow has only
      // CAGED-tagged ones.
      const fingering =
        (await prisma.chordFingering.findFirst({
          where: { chordId: ref.chordId, cagedShape: null },
        })) ?? (await prisma.chordFingering.findFirst({ where: { chordId: ref.chordId } }))
      if (fingering) {
        ref.fingeringId = fingering.id
        changed = true
      }
    }
    if (changed) {
      await prisma.exercise.update({ where: { id: ex.id }, data: { payload: payload as object } })
      updated++
    }
  }
  console.log(`✓ pinned fingerings on ${updated} chord_changes exercises`)
}

// ─── Chord fingerings from @tombatossals/chords-db ─────────────────────────────
//
// ChordsDbPosition/ChordsDbEntry/resolveChordName live near chordDefs above —
// this section reuses them.

function buildFingeringData(pos: ChordsDbPosition) {
  // chords-db: frets[0]=low E (string 6); we want strings[0]=high e (string 1)
  const reversed = [...pos.frets].reverse()
  const strings = reversed.map((fret) => {
    if (fret === -1) return { type: 'muted' as const }
    if (fret === 0) return { type: 'open' as const }
    return { type: 'fret' as const, fret: fret + pos.baseFret - 1 }
  })

  let barre: { fret: number; fromString: number; toString: number } | null = null
  if (pos.barres && pos.barres.length > 0) {
    const absoluteBarreFret = pos.barres[0] + pos.baseFret - 1
    // Determine which svguitar strings (1-based, 1=high e=rightmost) are on the barre.
    // svguitar expects fromString >= toString (fromString = low-E side, toString = high-e side).
    const barreStringNums = strings
      .map((s, i) => (s.type === 'fret' && s.fret === absoluteBarreFret ? i + 1 : null))
      .filter((n): n is number => n !== null)
    const fromString = barreStringNums.length ? Math.max(...barreStringNums) : 6
    const toString = barreStringNums.length ? Math.min(...barreStringNums) : 1
    barre = { fret: absoluteBarreFret, fromString, toString }
  }

  return { version: 1 as const, startFret: pos.baseFret, strings, barre }
}

// ─── CAGED shape generation (ADR-0056) ──────────────────────────────────────────
//
// Templates and the transposition formula live in ./caged-shapes.ts (a pure,
// side-effect-free module) rather than here, so they can be unit tested
// directly — importing seed.ts itself runs the whole seeding script.

// One-time backfill for chord "G"'s original 5 hand-authored CAGED shapes,
// seeded before this generalized formula existed: 2 of the 5 (G-shape,
// A-shape) used an inconsistent startFret with one extra row of padding
// above the lowest fretted position, unlike the other 3. Corrects
// fingeringData.startFret in place (never touches fret/barre positions or
// row ids, so nothing that already references a fingering by id — e.g. a
// pinned chord_changes exercise — breaks). Idempotent: no-op once already
// correct.
async function fixCagedShapeStartFretPadding(): Promise<void> {
  const rows = await prisma.chordFingering.findMany({ where: { cagedShape: { not: null } } })
  let fixed = 0
  for (const row of rows) {
    const data = row.fingeringData as unknown as {
      version: 1
      startFret: number
      strings: CagedStringState[]
      barre: { fret: number; fromString: number; toString: number } | null
    }
    const frettedFrets = data.strings
      .filter((s): s is { type: 'fret'; fret: number } => s.type === 'fret')
      .map((s) => s.fret)
    if (frettedFrets.length === 0) continue
    const correctStartFret = Math.max(1, Math.min(...frettedFrets))
    if (data.startFret === correctStartFret) continue
    await prisma.chordFingering.update({
      where: { id: row.id },
      data: { fingeringData: { ...data, startFret: correctStartFret } as object },
    })
    fixed++
  }
  if (fixed > 0) console.log(`✓ fixed startFret padding on ${fixed} existing CAGED shapes`)
}

// Idempotent per (chord, shape): only creates whatever's missing, so it
// safely backfills onto an already-partially-seeded instance (e.g. one that
// only has chord G's original 5 shapes) via a non-destructive
// `npx prisma db seed` run, without requiring `prisma migrate reset`.
async function seedCagedShapes(): Promise<void> {
  await fixCagedShapeStartFretPadding()

  const roots = Object.keys(ROOT_SEMITONES)
  let created = 0
  for (const root of roots) {
    for (const quality of ['major', 'minor'] as const) {
      const chordName = quality === 'major' ? root : `${root}m`
      const chord = await prisma.chord.findFirst({ where: { name: chordName } })
      if (!chord) {
        console.log(`⚠ Chord "${chordName}" not found — skipping CAGED shape seeding`)
        continue
      }
      const templates = quality === 'major' ? CAGED_MAJOR_TEMPLATES : CAGED_MINOR_TEMPLATES
      const targetRootSemitone = ROOT_SEMITONES[root]

      for (const shapeLetter of CAGED_SHAPE_LETTERS) {
        const alreadyTagged = await prisma.chordFingering.findFirst({
          where: { chordId: chord.id, cagedShape: shapeLetter },
        })
        if (alreadyTagged) continue

        const { strings, barre, startFret, offset } = transposeCagedShape(
          templates[shapeLetter],
          targetRootSemitone,
        )
        await prisma.chordFingering.create({
          data: {
            chordId: chord.id,
            label: cagedShapeLabel(
              shapeLetter,
              offset,
              templates[shapeLetter].barreStrings !== null,
            ),
            cagedShape: shapeLetter,
            fingeringData: { version: 1, startFret, strings, barre } as object,
            source: 'seed',
          },
        })
        created++
      }
    }
  }
  console.log(`✓ ${created} CAGED shapes tagged across ${roots.length * 2} major/minor chords`)
}

// Idempotent (skips if a `caged` exercise already exists) and callable from
// both the fresh-install flow and the already-seeded backfill branch, since
// exercise creation there is otherwise gated behind the one-time `alreadySeeded`
// check. Depends on seedCagedShapes() (chord "g" + its 5 tagged shapes) and
// the "Acordes" category already existing.
async function seedCagedExercise(): Promise<void> {
  const existing = await prisma.exercise.findFirst({ where: { type: 'caged' } })
  if (existing) {
    console.log('✓ Caged exercise already seeded — skipping')
    return
  }

  const chord = await prisma.chord.findUnique({ where: { id: 'g' } })
  const category = await prisma.category.findFirst({ where: { name: 'Acordes' } })
  if (!chord || !category) {
    console.log('⚠ Chord "g" or category "Acordes" not found — skipping caged exercise seeding')
    return
  }

  const name = 'CAGED — Sol mayor, las 5 formas'
  await prisma.exercise.create({
    data: {
      name,
      difficulty: 3,
      bpm: 70,
      physicalIntensity: 2,
      isWarmup: false,
      successCriteria: { version: 1, type: 'repetitions', count: 5 },
      instructions: defaultExerciseInstructions({ name, type: 'caged', bpm: 70 }),
      type: 'caged',
      payload: {
        version: 1,
        chordId: chord.id,
        selectedShapes: ['C', 'A', 'G', 'E', 'D'],
        sequenceType: 'fixed',
        advanceMode: 'bpm',
        beatsPerShape: 4,
      },
      source: 'seed',
      categories: { create: [{ categoryId: category.id }] },
    },
  })
  console.log('✓ 1 caged exercise')
}

// A minimal valid WAV file (44-byte header + PCM16 mono silence) generated
// in memory rather than shipped as a committed binary fixture — self
// contained, no external URL to keep alive, works identically in dev and
// prod. Long enough (12s) to fit a real Loop Segment inside it.
function generateSilentWav(durationSeconds: number): Buffer {
  const sampleRate = 8000
  const bytesPerSample = 2
  const dataSize = sampleRate * durationSeconds * bytesPerSample
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20) // PCM
  buffer.writeUInt16LE(1, 22) // mono
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * bytesPerSample, 28)
  buffer.writeUInt16LE(bytesPerSample, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)
  // PCM samples stay zeroed (silence) — Buffer.alloc already zero-fills.
  return buffer
}

// Completes the "one exercise per type" set (issue #469) — the looper type
// needs a real, playable Media Source, unlike every other type here. Writes
// a generated silent WAV directly via the same uploadsRoot/exercises/{id}/
// convention DiskFileStorageAdapter.save() uses, so the resulting
// mediaSource.filePath resolves through the app's normal /uploads/* static
// route with no extra wiring.
async function seedLooperExercise(): Promise<void> {
  const name = 'Looper — pista de ejemplo'
  // By name, not "does any looper exercise exist" — dev/test instances
  // routinely accumulate their own looper Exercises from E2E fixtures, and
  // a type-wide check would wrongly treat one of those as covering this
  // curated example, silently skipping it forever.
  const existing = await prisma.exercise.findFirst({ where: { name } })
  if (existing) {
    console.log('✓ Looper exercise already seeded — skipping')
    return
  }

  const category = await prisma.category.findFirst({ where: { name: 'Repertorio' } })
  if (!category) {
    console.log('⚠ Category "Repertorio" not found — skipping looper exercise seeding')
    return
  }

  const exerciseId = randomUUID()
  const filename = 'silencio.wav'
  const dir = join(UPLOADS_ROOT, 'exercises', exerciseId)
  await mkdir(dir, { recursive: true })
  const filePath = join(dir, filename)
  await writeFile(filePath, generateSilentWav(12))

  await prisma.exercise.create({
    data: {
      id: exerciseId,
      name,
      difficulty: 2,
      physicalIntensity: 2,
      isWarmup: false,
      successCriteria: {
        version: 1,
        type: 'free',
        content: 'Toca todo el segmento en bucle sin perder el sitio.',
      },
      instructions: defaultExerciseInstructions({ name, type: 'looper' }),
      type: 'looper',
      payload: {
        version: 1,
        mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath },
        segments: [{ label: 'Ejemplo', start: 2, end: 8, repeatCount: 3, playbackRate: 1 }],
      },
      source: 'seed',
      categories: { create: [{ categoryId: category.id }] },
    },
  })
  console.log('✓ 1 looper exercise')
}

// Completes the "one exercise per type" set (issue #481) — the guitar_pro
// type needs a real, parseable Guitar Pro file (AlphaTab renders it in the
// execution screen), unlike types whose payload is self-contained data. A
// hand-rolled minimal file wouldn't be a valid Guitar Pro binary, so this
// copies the same real fixture already used by the guitar_pro E2E specs
// (`e2e/fixtures/12-bar-blues.gp`) — committed a second time under
// `backend/prisma/fixtures/` because `e2e/` isn't mounted into the backend
// container (see docker-compose.yml). Written to disk via the same
// uploadsRoot/exercises/{id}/ convention DiskFileStorageAdapter.save() uses,
// so payload.filePath resolves through the app's normal /uploads/* static
// route with no extra wiring.
async function seedGuitarProExercise(): Promise<void> {
  const name = 'Guitar Pro — pista de ejemplo'
  // By name, not "does any guitar_pro exercise exist" — dev/test instances
  // routinely accumulate their own guitar_pro Exercises from E2E fixtures,
  // and a type-wide check would wrongly treat one of those as covering this
  // curated example, silently skipping it forever.
  const existing = await prisma.exercise.findFirst({ where: { name } })
  if (existing) {
    console.log('✓ Guitar Pro exercise already seeded — skipping')
    return
  }

  const category = await prisma.category.findFirst({ where: { name: 'Repertorio' } })
  if (!category) {
    console.log('⚠ Category "Repertorio" not found — skipping guitar_pro exercise seeding')
    return
  }

  const exerciseId = randomUUID()
  const originalFilename = '12-bar-blues.gp'
  const fixtureBytes = await readFile(join(FIXTURES_ROOT, originalFilename))
  const dir = join(UPLOADS_ROOT, 'exercises', exerciseId)
  await mkdir(dir, { recursive: true })
  const filePath = join(dir, originalFilename)
  await writeFile(filePath, fixtureBytes)

  await prisma.exercise.create({
    data: {
      id: exerciseId,
      name,
      difficulty: 2,
      physicalIntensity: 2,
      isWarmup: false,
      successCriteria: {
        version: 1,
        type: 'free',
        content: 'Toca la pista de principio a fin siguiendo la tablatura.',
      },
      instructions: defaultExerciseInstructions({ name, type: 'guitar_pro' }),
      type: 'guitar_pro',
      payload: {
        version: 1,
        filePath,
        originalFilename,
        trackIndex: 0,
        artist: null,
      },
      source: 'seed',
      categories: { create: [{ categoryId: category.id }] },
    },
  })
  console.log('✓ 1 guitar_pro exercise')
}

// Idempotency guard is per chord (does THIS chord already have generic,
// non-CAGED fingerings?), not a single table-wide count — a table-wide count
// broke this function entirely once seedCagedShapes() started creating rows
// first, since any row at all (even just chord G's 5 CAGED-tagged ones) made
// the whole function skip itself forever, for every chord (ADR-0056). CAGED
// fingerings (cagedShape !== null) are deliberately excluded from the check
// and don't block a chord from also getting its generic positions — the two
// are additive, not alternatives (ADR-0054).
async function seedFingerings(): Promise<void> {
  let created = 0
  for (const entry of allChordsDbEntries) {
    const chordName = resolveChordName(entry.key, entry.suffix)
    const chord = await prisma.chord.findFirst({ where: { name: chordName } })
    if (!chord) continue
    const existing = await prisma.chordFingering.count({
      where: { chordId: chord.id, cagedShape: null },
    })
    if (existing > 0) continue
    for (let i = 0; i < Math.min(entry.positions.length, 3); i++) {
      const pos = entry.positions[i]
      await prisma.chordFingering.create({
        data: {
          chordId: chord.id,
          label: `Posición ${i + 1}`,
          fingeringData: buildFingeringData(pos) as object,
          source: 'seed',
        },
      })
      created++
    }
  }
  console.log(`✓ ${created} chord fingerings`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
