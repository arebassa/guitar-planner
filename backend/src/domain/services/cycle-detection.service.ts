export interface CategoryNode {
  id: string
  parentId: string | null
}

export function wouldCreateCycle(
  categoryId: string,
  proposedParentId: string | null,
  allCategories: ReadonlyArray<CategoryNode>,
): boolean {
  if (proposedParentId === null) return false
  if (proposedParentId === categoryId) return true

  const byId = new Map(allCategories.map((c) => [c.id, c]))
  const visited = new Set<string>()
  let current = byId.get(proposedParentId)

  while (current) {
    if (visited.has(current.id)) return true
    visited.add(current.id)
    if (current.parentId === categoryId) return true
    current = current.parentId ? byId.get(current.parentId) : undefined
  }

  return false
}
