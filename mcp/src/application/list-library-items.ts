import {
  GatewayError,
  type GuitarPlannerGateway,
  type LibraryKind,
} from '../domain/ports/guitar-planner.gateway.js'

export interface ListLibraryItemsInput {
  kind: LibraryKind
  query?: string
  chordId?: string
  limit: number
}

export async function listLibraryItems(
  gateway: GuitarPlannerGateway,
  { kind, query, chordId, limit }: ListLibraryItemsInput,
): Promise<{ total: number; items: unknown[] }> {
  if (kind === 'chord_fingering' && !chordId) {
    throw new GatewayError('invalid_data', 'chordId is required to list chord fingerings')
  }
  let items = await gateway.listLibraryItems(kind, { query, chordId })
  const needle = query?.trim().toLowerCase()
  if (needle && kind !== 'chord') {
    items = items.filter((item) => {
      const { name, label } = item as { name?: string; label?: string }
      return (name ?? label ?? '').toLowerCase().includes(needle)
    })
  }
  // "G" also finds "Gm" and "A/G": the exact name goes first.
  if (needle && kind === 'chord') {
    const exact = (item: unknown) => (item as { name?: string }).name?.toLowerCase() === needle
    items = [...items].sort((a, b) => Number(exact(b)) - Number(exact(a)))
  }
  return { total: items.length, items: items.slice(0, limit) }
}
