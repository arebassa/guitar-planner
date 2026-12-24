/** Who created a piece of content (ADR-0077). Informational only: no behaviour depends on it. */
export const CONTENT_SOURCE = {
  SEED: 'seed',
  USER: 'user',
  ASSISTANT: 'assistant',
} as const

export type ContentSource = (typeof CONTENT_SOURCE)[keyof typeof CONTENT_SOURCE]

/** The source to store for content created through the API; `seed` is reserved for the seeder. */
export function creationSource(value: unknown): ContentSource {
  if (value === undefined) return CONTENT_SOURCE.USER
  if (value === CONTENT_SOURCE.USER || value === CONTENT_SOURCE.ASSISTANT) return value
  throw Object.assign(new Error('source must be "user" or "assistant"'), { status: 422 })
}
