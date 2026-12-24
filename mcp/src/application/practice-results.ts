import {
  GatewayError,
  type ContentSource,
  type GuitarPlannerGateway,
  type PlannedExerciseRecord,
  type PracticeRecord,
} from '../domain/ports/guitar-planner.gateway.js'
import { plainText } from './plain-text.js'

/*
 * What was prescribed and what was recorded, as objective data: nothing is
 * aggregated or judged here, and an unknown value is null, never zero.
 */

/** Finished Practices, most recent first, with what is needed to compare sessions. */
export async function listPracticeHistory(
  gateway: GuitarPlannerGateway,
  page: number,
  pageSize: number,
) {
  const history = await gateway.getPracticeHistory(page, pageSize)
  return {
    page: history.page,
    pageSize: history.pageSize,
    total: history.total,
    practices: history.items.map((practice) => ({
      ...summary(practice),
      exercises: practice.plannedExercises.map((planned) => ({
        exerciseId: planned.exerciseId,
        exerciseName: planned.snapshotExerciseName,
        variationId: planned.variationId,
        variationName: planned.snapshotVariationName,
        state: planned.state,
        executedAt: planned.execution?.createdAt ?? null,
      })),
    })),
  }
}

export async function getPracticeResults(gateway: GuitarPlannerGateway, practiceId: string) {
  const practice = await gateway.getPractice(practiceId)
  const source = sourceLookup(gateway)
  return {
    ...summary(practice),
    notes: plainText(practice.notes),
    plannedDurationMinutes: practice.totalDurationMinutes || null,
    // Wall time from start to finish, without rests and pauses.
    effectiveSessionSeconds:
      practice.startedAt && practice.completedAt
        ? (practice.effectivePracticeDuration ?? null)
        : null,
    exercises: await Promise.all(
      practice.plannedExercises.map(async (planned) => ({
        ...result(planned),
        exerciseSource: await source.exercise(planned.exerciseId),
        variationSource: await source.variation(planned.exerciseId, planned.variationId),
      })),
    ),
  }
}

function summary(practice: PracticeRecord) {
  return {
    practiceId: practice.id,
    templateId: practice.templateId,
    templateName: practice.snapshotTemplateName,
    state: practice.state,
    scheduledDate: practice.scheduledDate?.slice(0, 10) ?? null,
    label: practice.label,
    startedAt: practice.startedAt,
    completedAt: practice.completedAt,
    overallRating: practice.overallRating,
  }
}

function result(planned: PlannedExerciseRecord) {
  const execution = planned.execution
  const criterion = planned.snapshotSuccessCriteria
  return {
    plannedExerciseId: planned.id,
    order: planned.order,
    exerciseId: planned.exerciseId,
    exerciseName: planned.snapshotExerciseName,
    variationId: planned.variationId,
    variationName: planned.snapshotVariationName,
    state: planned.state,
    executedAt: execution?.createdAt ?? null,
    configuration: {
      type: planned.snapshotExerciseType,
      difficulty: planned.snapshotDifficulty,
      metronomePresetId: planned.snapshotMetronomePresetId,
      payload: planned.snapshotPayload,
    },
    plannedDurationSeconds:
      planned.plannedDurationMode === 'indefinite' ? null : planned.plannedDurationSeconds,
    actualDurationSeconds: execution?.durationSeconds ?? null,
    targetBpm: planned.snapshotBpm,
    achievedBpm: execution?.actualBpm ?? null,
    rating: execution?.rating ?? null,
    successCriteria:
      criterion?.['type'] === 'free'
        ? { ...criterion, content: plainText(criterion['content']) }
        : criterion,
    criteriaMet: execution?.criteriaMet ?? null,
    checklist: execution?.checklistResults ?? null,
    notes: plainText(execution?.notes),
  }
}

/** Who created the content; a Practice keeps no copy, so it is read from the library. */
function sourceLookup(gateway: GuitarPlannerGateway) {
  const cache = new Map<string, Promise<ContentSource | null>>()
  const read = (key: string, load: () => Promise<{ source: ContentSource }>) => {
    let found = cache.get(key)
    if (!found) {
      found = load().then(
        (item) => item.source,
        (err: unknown) => {
          if (err instanceof GatewayError && err.code === 'not_found') return null
          throw err
        },
      )
      cache.set(key, found)
    }
    return found
  }
  return {
    exercise: (id: string | null) =>
      id ? read(id, () => gateway.getExercise(id)) : Promise.resolve(null),
    variation: (exerciseId: string | null, id: string | null) =>
      exerciseId && id
        ? read(`${exerciseId}/${id}`, () => gateway.getVariation(exerciseId, id))
        : Promise.resolve(null),
  }
}
