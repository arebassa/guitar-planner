import { describe, it, expect, vi } from 'vitest'
import { Ajv } from 'ajv'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { EXERCISE_TYPE } from '../domain/model/exercise-type.js'
import { SUCCESS_CRITERION_TYPE } from '../domain/model/success-criterion.js'
import type { ExerciseTypePlugin } from '../domain/ports/exercise-type.port.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'
import { ChordChangesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/chord-changes-exercise-type.plugin.js'
import { StrummingExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/strumming-exercise-type.plugin.js'
import { ChordProgressionExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/chord-progression-exercise-type.plugin.js'
import { FretboardNotesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/fretboard-notes-exercise-type.plugin.js'
import { FretboardSweepExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/fretboard-sweep-exercise-type.plugin.js'
import { DegreeChangesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/degree-changes-exercise-type.plugin.js'
import { SightReadingExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/sight-reading-exercise-type.plugin.js'
import { ScalesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/scales-exercise-type.plugin.js'
import { GuitarProExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/guitar-pro-exercise-type.plugin.js'
import { SpiderwalkExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/spiderwalk-exercise-type.plugin.js'
import { LooperExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/looper-exercise-type.plugin.js'
import { CagedExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/caged-exercise-type.plugin.js'
import { TriadShapesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/triad-shapes-exercise-type.plugin.js'
import { TriadChangesExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/triad-changes-exercise-type.plugin.js'
import { FreeCriterionPlugin } from '../infrastructure/adapters/success-criterion/free-criterion.plugin.js'
import { BpmTargetCriterionPlugin } from '../infrastructure/adapters/success-criterion/bpm-target-criterion.plugin.js'
import { RepetitionsCriterionPlugin } from '../infrastructure/adapters/success-criterion/repetitions-criterion.plugin.js'
import { ConsecutiveRepetitionsCriterionPlugin } from '../infrastructure/adapters/success-criterion/consecutive-repetitions-criterion.plugin.js'
import { ChecklistCriterionPlugin } from '../infrastructure/adapters/success-criterion/checklist-criterion.plugin.js'

const plugins: ExerciseTypePlugin[] = [
  new FreeExerciseTypePlugin(),
  new RepertoireExerciseTypePlugin(),
  new ChordChangesExerciseTypePlugin(),
  new StrummingExerciseTypePlugin(),
  new ChordProgressionExerciseTypePlugin(),
  new FretboardNotesExerciseTypePlugin(),
  new FretboardSweepExerciseTypePlugin(),
  new DegreeChangesExerciseTypePlugin(),
  new SightReadingExerciseTypePlugin(),
  new ScalesExerciseTypePlugin(),
  new GuitarProExerciseTypePlugin(),
  new SpiderwalkExerciseTypePlugin(),
  new LooperExerciseTypePlugin(),
  new CagedExerciseTypePlugin(),
  new TriadShapesExerciseTypePlugin(),
  new TriadChangesExerciseTypePlugin(),
]
const criteria = [
  new FreeCriterionPlugin(),
  new BpmTargetCriterionPlugin(),
  new RepetitionsCriterionPlugin(),
  new ConsecutiveRepetitionsCriterionPlugin(),
  new ChecklistCriterionPlugin(),
]

const ajv = new Ajv({ strict: false })

/**
 * Fields a schema requires that the validator (deliberately not rewritten) does
 * not check. Listed so that any other drift between the two fails the test.
 */
const NOT_CHECKED_BY_VALIDATOR: Record<string, string[]> = {
  chord_changes: ['version'],
  chord_progression: ['version'],
  scales: ['version'],
}

type Path = (string | number)[]

/** Every field of the example, going into objects and the first array item. */
function fieldPaths(value: unknown, prefix: Path = []): Path[] {
  if (Array.isArray(value)) return value.length ? fieldPaths(value[0], [...prefix, 0]) : []
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, child]) => [
    [...prefix, key],
    ...fieldPaths(child, [...prefix, key]),
  ])
}

function without(example: Record<string, unknown>, path: Path): Record<string, unknown> {
  const copy = structuredClone(example)
  let node = copy as Record<string | number, unknown>
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>
  delete node[path.at(-1)!]
  return copy
}

describe('Exercise type catalog (ADR-0079)', () => {
  it('describes every exercise type and success criterion', () => {
    expect(plugins.map((p) => p.typeId).sort()).toEqual(Object.values(EXERCISE_TYPE).sort())
    expect(criteria.map((c) => c.type).sort()).toEqual(Object.values(SUCCESS_CRITERION_TYPE).sort())
  })

  it.each(plugins.map((p) => [p.typeId, p] as const))(
    '%s: the example satisfies its schema and the real validator',
    (_, plugin) => {
      const { payloadSchema, example } = plugin.describe()
      const valid = ajv.validate(payloadSchema, example)
      expect(ajv.errors).toBeNull()
      expect(valid).toBe(true)
      expect(() => plugin.validatePayload(example)).not.toThrow()
    },
  )

  it.each(plugins.map((p) => [p.typeId, p] as const))(
    '%s: the validator rejects the example without each required field',
    (typeId, plugin) => {
      const { payloadSchema, example, unavailableReason } = plugin.describe()
      if (unavailableReason) return
      const unchecked = fieldPaths(example)
        .filter((path) => !ajv.validate(payloadSchema, without(example, path)))
        .filter((path) => {
          try {
            plugin.validatePayload(without(example, path))
            return true
          } catch {
            return false
          }
        })
        .map((path) => path.join('.'))
      expect(unchecked).toEqual(NOT_CHECKED_BY_VALIDATOR[typeId] ?? [])
    },
  )

  it.each(plugins.filter((p) => !p.describe().payloadRequired).map((p) => [p.typeId, p] as const))(
    '%s: the default payload is already a valid configuration',
    (_, plugin) => {
      expect(ajv.validate(plugin.describe().payloadSchema, plugin.defaultPayload())).toBe(true)
    },
  )

  it.each(criteria.map((c) => [c.type, c] as const))(
    '%s criterion: the example satisfies its schema and validator',
    (_, criterion) => {
      const { schema, example } = criterion.describe()
      expect(ajv.validate(schema, example)).toBe(true)
      expect(criterion.validate(example)).toBe(true)
    },
  )
})

describe('CreateExercise without a configuration (ADR-0079)', () => {
  const registry = new ExerciseTypeRegistryAdapter()
  for (const plugin of plugins) registry.register(plugin)
  const repo = { create: vi.fn(async (data: unknown) => data) }
  const useCase = new CreateExercise(repo as never, {} as never, registry)
  const create = (type: string, payload?: Record<string, unknown>) =>
    useCase.execute({
      name: 'x',
      difficulty: 1,
      categoryIds: ['c'],
      type: type as never,
      payload,
    })

  const needsPayload = plugins.filter((p) => p.describe().payloadRequired)
  const usableDefault = plugins.filter((p) => !p.describe().payloadRequired)

  it.each(needsPayload.map((p) => [p.typeId]))('%s: rejects an omitted payload', async (type) => {
    await expect(create(type)).rejects.toMatchObject({ status: 422 })
  })

  it.each(usableDefault.map((p) => [p.typeId]))('%s: uses the default payload', async (type) => {
    await expect(create(type)).resolves.toMatchObject({ payload: { version: 1 } })
  })

  // Excluded: the app creates guitar_pro and uploaded looper media empty and
  // uploads the file afterwards; strumming's legacy v1 validator accepts an
  // empty pattern.
  const acceptsEmptyDefault = ['guitar_pro', 'looper', 'strumming']
  it.each(
    needsPayload.filter((p) => !acceptsEmptyDefault.includes(p.typeId)).map((p) => [p.typeId, p]),
  )('%s: rejects the empty default payload sent explicitly', async (type, plugin) => {
    await expect(create(type, plugin.defaultPayload())).rejects.toMatchObject({ status: 422 })
  })
})
