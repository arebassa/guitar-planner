import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import type { GuitarPlannerGateway } from '../../domain/ports/guitar-planner.gateway.js'
import { ContentCreator } from '../../application/create-content.js'
import { answer } from './answer.js'

/** Adds content; never edits, archives or deletes. */
const additive = { readOnlyHint: false, destructiveHint: false, idempotentHint: true }

const name = z.string().trim().min(1)
const difficulty = z.number().int().min(1).max(5)
const bpm = z.number().int().min(20).max(300)
const minutes = z.number().int().min(1)
const level = z.enum(['low', 'medium', 'high'])

const RETRY_NOTE =
  'Safe to retry: if the name is already taken nothing is created and the answer is {created: false} with the existing item, which may differ from what you asked for.'

export function registerWriteTools(server: McpServer, gateway: GuitarPlannerGateway): void {
  const creator = new ContentCreator(gateway)

  server.registerTool(
    'create_exercise',
    {
      description: `Create an exercise of any creatable type. For a song section use type chord_progression with harmony "chords" (see its alternativeExample): find chords, fingerings and patterns first, never invent ids. Call get_exercise_type_schema first for the payload and success criterion formats; take library ids from list_library_items or list_strumming_patterns. ${RETRY_NOTE}`,
      inputSchema: z.strictObject({
        name,
        type: z.string().min(1).describe('From list_exercise_types'),
        difficulty,
        categoryIds: z.array(z.string().min(1)).min(1).describe('From list_categories'),
        payload: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('Required by the types whose payloadRequired is true'),
        instructions: z.string().optional().describe('Rich text (HTML)'),
        instructionsGateRecommended: z.boolean().optional(),
        successCriteria: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('One of the successCriteria formats of get_exercise_type_schema'),
        physicalIntensity: z.number().int().min(0).max(5).optional().describe('Physical load'),
        isWarmup: z.boolean().optional(),
        bpm: bpm.optional(),
        bpmProgressionStep: z.number().int().min(1).optional(),
        metronomePresetId: z.string().min(1).optional(),
        fixedDuration: z.boolean().optional(),
        minDurationMinutes: minutes.optional(),
        maxDurationMinutes: minutes.optional(),
        targetDurationMinutes: minutes.optional(),
        manualPriority: z.enum(['low', 'normal', 'high']).optional(),
        maintenanceFrequency: level.optional(),
        favorite: z.boolean().optional(),
        url: z.url().optional(),
        title: z.string().optional().describe('repertoire: title of the piece'),
        artistComposer: z.string().optional().describe('repertoire'),
        section: z.string().optional().describe('repertoire: part of the piece'),
        pieceStatusKey: z
          .string()
          .optional()
          .describe('repertoire: key from list_library_items(repertoire_status)'),
        currentBpm: bpm.optional().describe('repertoire'),
        targetBpm: bpm.optional().describe('repertoire'),
      }),
      annotations: additive,
    },
    (input) => answer(() => creator.exercise(input)),
  )

  server.registerTool(
    'create_variation',
    {
      description: `Add a variation to an exercise. Omitted values are inherited from the exercise; the success criterion always is. ${RETRY_NOTE} The name only has to be unique within the exercise.`,
      inputSchema: z.strictObject({
        exerciseId: z.string().min(1),
        name,
        description: z.string().optional(),
        difficulty: difficulty.optional(),
        bpm: bpm.optional(),
        strummingPatternId: z
          .string()
          .min(1)
          .optional()
          .describe(
            'For strumming and chord_progression exercises: pattern that replaces the exercise one (chord_progression: same time signature)',
          ),
        initialKey: z
          .string()
          .optional()
          .describe('chord_progression by degrees only: key to start in, e.g. G'),
        metronomePresetId: z.string().min(1).optional(),
        overrides: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            'Time and limit settings that replace the exercise or library ones, for the types whose get_exercise_type_schema has variationPayloadSchema. Omit a field to inherit it; null means no limit.',
          ),
        key: z.string().optional(),
        pattern: z.string().optional().describe('Free text'),
        fingering: z.string().optional().describe('Free text'),
        notes: z.string().optional(),
      }),
      annotations: additive,
    },
    ({ exerciseId, strummingPatternId, initialKey, overrides, ...fields }) =>
      answer(() => {
        const payload = {
          ...(strummingPatternId && { strummingPatternId }),
          ...(initialKey && { key: initialKey }),
          ...(overrides && { overrides }),
        }
        return creator.variation(exerciseId, {
          ...fields,
          ...(Object.keys(payload).length > 0 && { payload: { version: 1, ...payload } }),
        })
      }),
  )

  server.registerTool(
    'create_strumming_pattern',
    {
      description: `Add a strumming pattern to the library. The grid has bars x beats x (2 for eighth, 4 for sixteenth) cells, numbered from 0; 6/8 counts 6 beats. Only the cells with a stroke are listed. ${RETRY_NOTE}`,
      inputSchema: z.strictObject({
        name,
        timeSignature: z.enum(['4/4', '3/4', '2/4', '6/8']),
        subdivision: z.enum(['eighth', 'sixteenth']),
        bars: z.number().int().min(1).max(8).default(1),
        pattern: z
          .array(
            z.object({
              beat: z.number().int().min(0).describe('Cell number'),
              stroke: z.enum(['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest']),
            }),
          )
          .min(1),
      }),
      annotations: additive,
    },
    (input) =>
      answer(() =>
        creator.strummingPattern({ ...input, generationMode: 'fixed', randomConstraints: null }),
      ),
  )

  server.registerTool(
    'create_fretboard_preset',
    {
      description: `Save a reusable fretboard preset: a zone (where to practise) or a practice preset (pace and finishing). Exercises and variations take its id as overrides.zonePresetId or overrides.practicePresetId; get_exercise_type_schema('fretboard_notes') describes both formats. Check a zone with preview_fretboard_positions first. ${RETRY_NOTE}`,
      inputSchema: z.strictObject({
        kind: z.enum(['zone', 'practice']),
        name,
        description: z.string().optional(),
        zone: z.record(z.string(), z.unknown()).optional().describe('For kind zone'),
        settings: z
          .record(z.string(), z.unknown())
          .optional()
          .describe('For kind practice: timer, noteCount, endCondition, onTimeUp…'),
      }),
      annotations: additive,
    },
    (input) => answer(() => creator.fretboardPreset(input)),
  )

  server.registerTool(
    'create_practice_template',
    {
      description: `Create a practice template with exactly the prescribed exercises, each for a fixed time. Without variationId a block uses the base exercise. Block order is not execution order: each scheduled practice plays warm-ups first, then by descending physical intensity, with zero intensity last; only ties keep block order. ${RETRY_NOTE}`,
      inputSchema: z.strictObject({
        name,
        description: z.string().optional(),
        blocks: z
          .array(
            z.strictObject({
              exerciseId: z.string().min(1),
              variationId: z.string().min(1).optional().describe('From get_exercise'),
              durationSeconds: z.number().int().min(10),
            }),
          )
          .min(1),
        restBetweenExercises: z.boolean().optional(),
        restDurationSeconds: z.number().int().min(0).optional(),
        preStartCountdownSeconds: z.number().int().min(0).max(10).optional(),
      }),
      annotations: additive,
    },
    ({ blocks, ...fields }) =>
      answer(() =>
        creator.template({
          ...fields,
          blocks: blocks.map((block, order) => ({
            ...block,
            mode: 'pinned',
            durationMode: 'fixed',
            minExercises: 1,
            maxExercises: 1,
            order,
          })),
        }),
      ),
  )

  server.registerTool(
    'schedule_practice',
    {
      description:
        'Put a practice of a template on the calendar. Its configuration is frozen at this moment. Safe to retry: one practice per template and day; if it exists the answer is {created: false}. skippedBlocks lists what was left out and why; understockedBlocks lists category blocks that play fewer exercises than their minimum.',
      inputSchema: z.strictObject({
        templateId: z.string().min(1),
        date: z.iso.date().describe('YYYY-MM-DD'),
        label: z.string().optional().describe('e.g. morning'),
      }),
      annotations: additive,
    },
    (slot) => answer(() => creator.practice(slot)),
  )
}
