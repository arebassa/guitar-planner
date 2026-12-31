/**
 * Whether an existing chord progression item is what was asked for (ADR-0085).
 * A retry is identical; anything else must not pass for a successful creation.
 */

type Fields = Record<string, unknown>

/** Without the identity of each appearance, and without the spelled-out defaults. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, v]) => v !== null && v !== undefined && !['id', 'version'].includes(key))
      .filter(([key, v]) => !(key === 'generationMode' && v === 'fixed'))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => [key, canonical(v)]),
  )
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null))

function differing(requested: Fields, existing: Fields, always: string[]): string[] {
  const fields = new Set([...Object.keys(requested), ...always])
  fields.delete('name')
  return [...fields].filter((field) => {
    if (field === 'categoryIds') {
      const ids = ((existing['categories'] ?? []) as { id: string }[]).map((c) => c.id)
      return !same([...ids].sort(), [...(requested[field] as string[])].sort())
    }
    return !same(requested[field], existing[field])
  })
}

export const exerciseDifferences = (requested: Fields, existing: Fields) =>
  differing(requested, existing, ['type', 'payload', 'bpm'])

export const variationDifferences = (requested: Fields, existing: Fields) => {
  const payload = (p: unknown) => canonical(p ?? {})
  return differing(
    { ...requested, payload: payload(requested['payload']) },
    { ...existing, payload: payload(existing['payload']) },
    ['bpm'],
  )
}
