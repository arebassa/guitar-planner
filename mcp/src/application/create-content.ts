import {
  GatewayError,
  type BlockWarning,
  type Exercise,
  type FretboardPreset,
  type GuitarPlannerGateway,
  type NewContent,
  type Practice,
  type ScheduleSlot,
  type StrummingPattern,
  type Template,
  type Variation,
} from '../domain/ports/guitar-planner.gateway.js'
import { exerciseDifferences, variationDifferences } from './progression-differences.js'

/** `created: false` means an item with that name was already there, untouched. */
export interface Creation<T> {
  created: boolean
  item: T
}

export interface Scheduling extends Creation<Practice> {
  skippedBlocks: BlockWarning[]
  understockedBlocks: BlockWarning[]
}

type Draft = { name: string; [field: string]: unknown }

/** A category block short of its minimum still plays the exercises it has. */
const isSkipped = (warning: BlockWarning) =>
  warning.kind === 'pinned' || warning['eligibleCount'] === 0

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Creation that is safe to retry: the API does not enforce unique names, so the
 * name is looked up first. Calls are serialised so that a retry arriving while
 * the first attempt is still running cannot create a second copy.
 */
export class ContentCreator {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly gateway: GuitarPlannerGateway) {}

  exercise(draft: Draft): Promise<Creation<Exercise>> {
    return this.once(
      draft,
      () => this.gateway.listExercises({}),
      (body) => this.gateway.createExercise(body),
      (existing) =>
        existing.type === 'chord_progression' || draft['type'] === 'chord_progression'
          ? exerciseDifferences(draft, existing)
          : [],
    )
  }

  /** Names are only unique within their exercise. */
  variation(exerciseId: string, draft: Draft): Promise<Creation<Variation>> {
    return this.once(
      draft,
      () => this.gateway.listVariations(exerciseId),
      (body) => this.gateway.createVariation(exerciseId, body),
      async (existing) =>
        (await this.gateway.getExercise(exerciseId)).type === 'chord_progression'
          ? variationDifferences(draft, existing)
          : [],
    )
  }

  strummingPattern(draft: Draft): Promise<Creation<StrummingPattern>> {
    return this.once(
      draft,
      () => this.gateway.listStrummingPatterns(),
      (body) => this.gateway.createStrummingPattern(body),
    )
  }

  /** Names are only unique within their kind. */
  fretboardPreset(draft: Draft): Promise<Creation<FretboardPreset>> {
    return this.once(
      draft,
      async () =>
        (await this.gateway.listFretboardPresets()).filter((p) => p.kind === draft['kind']),
      (body) => this.gateway.createFretboardPreset(body),
    )
  }

  template(draft: Draft): Promise<Creation<Template>> {
    return this.once(
      draft,
      () => this.gateway.listTemplates(),
      (body) => this.gateway.createTemplate(body),
    )
  }

  /**
   * One Practice per template and day. A template whose every block would be
   * skipped is refused: it would leave an empty Practice nobody here can delete.
   */
  practice(slot: ScheduleSlot): Promise<Scheduling> {
    return this.serialised(async () => {
      const existing = (await this.gateway.listPractices(slot.date)).find(
        (p) => p.templateId === slot.templateId,
      )
      if (existing) {
        return { created: false, item: existing, skippedBlocks: [], understockedBlocks: [] }
      }

      const template = await this.gateway.getTemplate(slot.templateId)
      const warnings = await this.gateway.getBlockWarnings(slot.templateId)
      const blocks = template['blocks'] as unknown[]
      const skipped = warnings.filter(isSkipped)
      if (skipped.length >= blocks.length) {
        throw new GatewayError(
          'invalid_data',
          `Every block of the template would be skipped: ${JSON.stringify(skipped)}`,
        )
      }
      const item = await this.gateway.schedulePractice(slot)
      const understocked = warnings.filter((w) => !isSkipped(w))
      return { created: true, item, skippedBlocks: skipped, understockedBlocks: understocked }
    })
  }

  private once<T extends { name: string }>(
    draft: Draft,
    list: () => Promise<T[]>,
    create: (body: NewContent) => Promise<T>,
    differences?: (existing: T) => string[] | Promise<string[]>,
  ): Promise<Creation<T>> {
    return this.serialised(async () => {
      const existing = (await list()).find((item) => sameName(item.name, draft.name))
      if (existing) {
        const fields = (await differences?.(existing)) ?? []
        if (fields.length > 0) {
          throw new GatewayError(
            'conflict',
            `Nothing was created: "${draft.name}" already exists (id ${(existing as { id?: string }).id}) with a different ${fields.join(', ')}. Use another name, or keep the existing one if it is what you want.`,
          )
        }
        return { created: false, item: existing }
      }
      return { created: true, item: await create({ ...draft, source: 'assistant' }) }
    })
  }

  private serialised<T>(run: () => Promise<T>): Promise<T> {
    const result = this.queue.then(run)
    this.queue = result.catch(() => {})
    return result
  }
}
