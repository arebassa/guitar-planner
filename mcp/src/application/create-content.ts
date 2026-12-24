import type {
  Exercise,
  GuitarPlannerGateway,
  NewContent,
  StrummingPattern,
  Variation,
} from '../domain/ports/guitar-planner.gateway.js'

/** `created: false` means an item with that name was already there, untouched. */
export interface Creation<T> {
  created: boolean
  item: T
}

type Draft = { name: string; [field: string]: unknown }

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
    )
  }

  /** Names are only unique within their exercise. */
  variation(exerciseId: string, draft: Draft): Promise<Creation<Variation>> {
    return this.once(
      draft,
      () => this.gateway.listVariations(exerciseId),
      (body) => this.gateway.createVariation(exerciseId, body),
    )
  }

  strummingPattern(draft: Draft): Promise<Creation<StrummingPattern>> {
    return this.once(
      draft,
      () => this.gateway.listStrummingPatterns(),
      (body) => this.gateway.createStrummingPattern(body),
    )
  }

  private once<T extends { name: string }>(
    draft: Draft,
    list: () => Promise<T[]>,
    create: (body: NewContent) => Promise<T>,
  ): Promise<Creation<T>> {
    const run = async () => {
      const existing = (await list()).find((item) => sameName(item.name, draft.name))
      if (existing) return { created: false, item: existing }
      return { created: true, item: await create({ ...draft, source: 'assistant' }) }
    }
    const result = this.queue.then(run)
    this.queue = result.catch(() => {})
    return result
  }
}
