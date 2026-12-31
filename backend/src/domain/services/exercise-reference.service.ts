import type { LibraryReference } from '../ports/exercise-type.port.js'
import type { LibraryReferencePort } from '../ports/library-reference.port.js'

/** Values at `path`, keeping array positions so a sibling parent can be matched. */
function valuesAt(payload: unknown, path: string): unknown[] {
  return path.split('.').reduce<unknown[]>(
    (values, segment) => {
      const isArray = segment.endsWith('[]')
      const key = isArray ? segment.slice(0, -2) : segment
      return values.flatMap((value) => {
        const next = (value as Record<string, unknown> | null | undefined)?.[key]
        if (!isArray) return [next]
        return Array.isArray(next) ? next : []
      })
    },
    [payload],
  )
}

/** Every library id in the payload must exist (ADR-0079). Empty values are the
 *  validator's business, not this check's. */
export async function validateLibraryReferences(
  references: readonly LibraryReference[],
  payload: Record<string, unknown>,
  library: LibraryReferencePort,
): Promise<void> {
  for (const { path, kind, parentPath } of references) {
    const ids = valuesAt(payload, path)
    const parents = parentPath ? valuesAt(payload, parentPath) : []
    for (const [index, id] of ids.entries()) {
      if (typeof id !== 'string' || !id) continue
      const parentId = parentPath ? String(parents[index]) : undefined
      if (!(await library.exists(kind, id, parentId))) {
        // One level of list at most, so the value's index is its position.
        const field = path.replace('[]', `[${index}]`)
        throw Object.assign(
          new Error(`${field}: no ${kind.replaceAll('_', ' ')} with id "${id}"`),
          {
            status: 422,
            field,
            ...(path.includes('[]') && { position: index + 1 }),
          },
        )
      }
    }
  }
}
