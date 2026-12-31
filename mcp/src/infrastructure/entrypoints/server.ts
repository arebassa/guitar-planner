import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import {
  LIBRARY_KINDS,
  type GuitarPlannerGateway,
} from '../../domain/ports/guitar-planner.gateway.js'
import { answer } from './answer.js'
import { registerWriteTools } from './write-tools.js'
import { listLibraryItems } from '../../application/list-library-items.js'
import { searchExercises } from '../../application/search-exercises.js'
import { getPracticeResults, listPracticeHistory } from '../../application/practice-results.js'

const readOnly = { readOnlyHint: true, openWorldHint: false }

export function createServer(gateway: GuitarPlannerGateway): McpServer {
  const server = new McpServer(
    { name: 'guitar-planner', version: '0.1.0' },
    {
      instructions:
        "Read the user's Guitar Planner library: exercises, their variations, categories, strumming patterns and practice templates, the results of finished practices, and add exercises, variations, strumming patterns, templates and scheduled practices. Nothing can be edited or deleted. `source` says who created each item: seed, user or assistant.",
    },
  )

  server.registerTool(
    'search_exercises',
    {
      description:
        'Search non-archived exercises in the library. All filters are optional. Returns summaries; use get_exercise for the full detail.',
      inputSchema: z.object({
        query: z.string().optional().describe('Text contained in the exercise name'),
        type: z
          .string()
          .optional()
          .describe('Exercise type, e.g. free, strumming, scales, chord_changes, repertoire'),
        categoryId: z.string().optional().describe('Id from list_categories'),
        limit: z.number().int().min(1).max(200).default(50),
      }),
      annotations: readOnly,
    },
    (input) => answer(() => searchExercises(gateway, input)),
  )

  server.registerTool(
    'get_exercise',
    {
      description:
        'Full detail of one exercise (instructions, success criteria, type payload) with its non-archived variations. A null or absent variation field is inherited from the exercise.',
      inputSchema: z.object({ exerciseId: z.string().min(1) }),
      annotations: readOnly,
    },
    ({ exerciseId }) =>
      answer(async () => {
        const [exercise, variations] = await Promise.all([
          gateway.getExercise(exerciseId),
          gateway.listVariations(exerciseId),
        ])
        return { ...exercise, variations }
      }),
  )

  server.registerTool(
    'get_effective_config',
    {
      description:
        'Time and limit settings a practice scheduled now would freeze for an exercise or one of its variations, and where each value comes from (library, exercise or variation). For chord_progression, progression gives each chord appearance with its resolved beats, startBeat and startSeconds, the effective pattern, bpm, totalBeats, cycleSeconds and the initial key: check it before scheduling. Scheduled practices keep their own copy: see list_practices.',
      inputSchema: z.object({
        exerciseId: z.string().min(1),
        variationId: z.string().min(1).optional(),
      }),
      annotations: readOnly,
    },
    ({ exerciseId, variationId }) =>
      answer(() => gateway.getEffectiveConfig(exerciseId, variationId)),
  )

  server.registerTool(
    'list_exercise_types',
    {
      description:
        'Every exercise type, whether it can be created, and whether it needs its own payload configuration.',
      annotations: readOnly,
    },
    () => answer(async () => ({ exerciseTypes: await gateway.listExerciseTypes() })),
  )

  server.registerTool(
    'get_exercise_type_schema',
    {
      description:
        'How to configure one exercise type: JSON Schema of its payload, an example, which fields hold library ids, and the success criterion formats. Placeholders like "<id of a ...>" in the example must be replaced with real ids.',
      inputSchema: z.object({ type: z.string().min(1).describe('From list_exercise_types') }),
      annotations: readOnly,
    },
    ({ type }) => answer(() => gateway.getExerciseType(type)),
  )

  server.registerTool(
    'list_library_items',
    {
      description:
        'Library items of one kind with their full configuration, to choose the ids an exercise needs. chord_progression items list their chords in order (chordId, fingeringId) with chordNames. Strumming patterns have their own tool.',
      inputSchema: z.object({
        kind: z.enum(LIBRARY_KINDS),
        query: z.string().optional().describe('Text in the name (chords: searched by the API)'),
        chordId: z.string().optional().describe('Required for chord_fingering'),
        limit: z.number().int().min(1).max(200).default(50),
      }),
      annotations: readOnly,
    },
    ({ kind, query, chordId, limit }) =>
      answer(() => listLibraryItems(gateway, { kind, query, chordId, limit })),
  )

  server.registerTool(
    'list_practices',
    {
      description:
        'Practices scheduled on a date; without a date, the ones still pending. plannedExercises show the frozen configuration (snapshot fields).',
      inputSchema: z.object({ date: z.iso.date().optional().describe('YYYY-MM-DD') }),
      annotations: readOnly,
    },
    ({ date }) => answer(async () => ({ practices: await gateway.listPractices(date) })),
  )

  server.registerTool(
    'list_practice_history',
    {
      description:
        'Finished practices (completed or partially completed), most recent first, one page at a time. Each exercise carries its ids, state (performed, skipped or not_performed) and execution date; get_practice_results has the results.',
      inputSchema: z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      }),
      annotations: readOnly,
    },
    ({ page, pageSize }) => answer(() => listPracticeHistory(gateway, page, pageSize)),
  )

  server.registerTool(
    'get_practice_results',
    {
      description:
        "Everything recorded about one practice. configuration and successCriteria are what was frozen when it was generated; changes made while playing (e.g. on the metronome) are not recorded. rating is the student's, 1 to 5. null means unknown, never zero. For repetition criteria, criteriaMet false can also mean the on-screen counter was not used.",
      inputSchema: z.object({ practiceId: z.string().min(1) }),
      annotations: readOnly,
    },
    ({ practiceId }) => answer(() => getPracticeResults(gateway, practiceId)),
  )

  server.registerTool(
    'list_categories',
    { description: 'Category tree used to organise exercises.', annotations: readOnly },
    () => answer(async () => ({ categories: await gateway.listCategories() })),
  )

  server.registerTool(
    'list_strumming_patterns',
    { description: 'Strumming patterns in the library.', annotations: readOnly },
    () => answer(async () => ({ strummingPatterns: await gateway.listStrummingPatterns() })),
  )

  server.registerTool(
    'list_templates',
    { description: 'Non-archived practice templates with their blocks.', annotations: readOnly },
    () => answer(async () => ({ templates: await gateway.listTemplates() })),
  )

  server.registerTool(
    'get_template',
    {
      description: 'One practice template with its blocks.',
      inputSchema: z.object({ templateId: z.string().min(1) }),
      annotations: readOnly,
    },
    ({ templateId }) => answer(() => gateway.getTemplate(templateId)),
  )

  server.registerTool(
    'list_fretboard_presets',
    {
      description:
        'Zone presets (where to practise) and practice presets (pace and finishing), factory and custom. Any zone combines with any practice preset.',
      inputSchema: z.object({ kind: z.enum(['zone', 'practice']).optional() }),
      annotations: readOnly,
    },
    ({ kind }) =>
      answer(async () => ({
        presets: (await gateway.listFretboardPresets()).filter((p) => !kind || p.kind === kind),
      })),
  )

  server.registerTool(
    'preview_fretboard_positions',
    {
      description:
        'The positions (string 1 highest, fret 0 open) and settings that fretboard_notes overrides would give, without saving anything. Without a drill it starts from the whole neck with every note. Invalid or empty configurations answer invalid_data.',
      inputSchema: z.strictObject({
        fretboardDrillId: z.string().min(1).optional(),
        overrides: z.record(z.string(), z.unknown()).optional().describe('As on the exercise'),
        variationOverrides: z.record(z.string(), z.unknown()).optional(),
      }),
      annotations: readOnly,
    },
    (input) => answer(() => gateway.previewFretboard(input)),
  )

  server.registerTool(
    'get_fretboard_answers',
    {
      description:
        'Every recorded question of fretboard drills, oldest first: position (string 1 highest, fret 0 open), expected and given note (in location mode the chosen position too: answerString, answerFret; in locate_all, string and fret are null and positions holds hits, wrong and missed), outcome (correct, wrong, timeout, skipped by the student, interrupted because the exercise ended: not an error), responseTimeMs without pauses (null without an answer) and limitMs. The settings it was asked with are the configuration.payload of that plannedExerciseId in get_practice_results. Practices done before answers were recorded have none: unknown, not zero.',
      inputSchema: z.strictObject({
        practiceId: z.string().min(1).optional(),
        exerciseId: z.string().min(1).optional(),
        from: z.iso.date().optional().describe('YYYY-MM-DD, UTC'),
        to: z.iso.date().optional().describe('YYYY-MM-DD, inclusive'),
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(500).optional(),
      }),
      annotations: readOnly,
    },
    (query) => answer(() => gateway.listAnswers(query)),
  )

  server.registerTool(
    'get_fretboard_stats',
    {
      description:
        'Fretboard answers. Two independent views, do not mix them. (1) questions: each question judged once and whole. evaluated = correct + wrong + timeout; accuracy = correct / evaluated; correct means nothing missing and nothing extra; partial = not correct but at least one target found; incorrect = none found. targets, targetsFound, targetsMissed and targetRate = targetsFound / targets cover location and locate_all only (naming a note has no target to find; location asks for one). falseSelections = positions picked that were not an answer. skipped and interrupted are counted apart and nothing of them is evaluated. A question is included, and judged whole, when any of its targets is inside the strings, frets and note filters. (2) total, byString, byFret, byNote, byMode, byDay and positions count per asked position, so accuracy there can be 100% while no question was correct. There, attempts = correct + wrong + timeouts (skipped and interrupted are only in presented, but the targets already found in a skipped or interrupted locate_all question do count as correct attempts of their position); accuracy = correct / attempts; meanMs, medianMs and p90Ms come from answered questions only (timedSample). Each position has a status: unpractised, insufficient (attempts below minSample), with falseSelections apart (an unpractised position can have some), difficulty (with reasons errors and/or slow, against minAccuracy and slowMs) or ok. These are thresholds, not a mastery estimate: always weigh the sample size. Use the difficult, slow, unpractised and insufficient positions to build a reinforcement zone for preview_fretboard_positions and create_variation.',
      inputSchema: z.strictObject({
        exerciseId: z.string().min(1).optional(),
        from: z.iso.date().optional().describe('YYYY-MM-DD, UTC'),
        to: z.iso.date().optional().describe('YYYY-MM-DD, inclusive'),
        mode: z.enum(['recognition', 'location', 'locate_all']).optional(),
        strings: z
          .string()
          .regex(/^[1-6](,[1-6])*$/)
          .optional()
          .describe('e.g. "3,4"'),
        fretFrom: z.number().int().min(0).max(22).optional(),
        fretTo: z.number().int().min(0).max(22).optional(),
        note: z.string().optional().describe('Sharp name, e.g. F#'),
        minSample: z.number().int().min(1).optional().describe('Default 5'),
        minAccuracy: z.number().min(0).max(1).optional().describe('Default 0.8'),
        slowMs: z.number().int().min(1).optional().describe('Default 4000'),
      }),
      annotations: readOnly,
    },
    (query) => answer(() => gateway.getFretboardStats(query)),
  )

  registerWriteTools(server, gateway)

  return server
}
