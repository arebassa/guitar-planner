import type { ChordProgression } from '../model/chord-progression.entity.js'
import type { ChordRepository } from '../ports/chord.repository.js'

/** Adds `chordNames`, in the order of `chords`; `null` for a deleted chord. */
export async function withChordNames(
  progression: ChordProgression,
  chords?: ChordRepository,
): Promise<ChordProgression & { chordNames?: (string | null)[] }> {
  if (!chords) return progression
  const chordNames = await Promise.all(
    progression.chords.map(async (ref) => (await chords.findById(ref.chordId))?.name ?? null),
  )
  return { ...progression, chordNames }
}
