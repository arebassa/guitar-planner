export interface FretPosition {
  string: number
  fret: number
}

export interface FretboardZone {
  include: { strings: number[]; frets: (number | { from: number; to: number })[] }[]
}

export const PITCH_CLASSES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** Strings 1 (highest) to 6, standard tuning. */
const OPEN_PITCH = [4, 11, 7, 2, 9, 4]

export const noteAt = ({ string, fret }: FretPosition): string =>
  PITCH_CLASSES[(OPEN_PITCH[string - 1]! + fret) % 12]!

export const positionKey = ({ string, fret }: FretPosition): string => `${string}:${fret}`

function toRanges(frets: number[]): (number | { from: number; to: number })[] {
  const runs: { from: number; to: number }[] = []
  for (const fret of [...frets].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1]
    if (last && fret === last.to + 1) last.to = fret
    else runs.push({ from: fret, to: fret })
  }
  return runs.map((run) => (run.from === run.to ? run.from : run))
}

/** The zone holding exactly these positions; strings with the same frets share a selector. */
export function zoneOf(positions: FretPosition[]): FretboardZone {
  const selectors = new Map<string, FretboardZone['include'][number]>()
  for (let string = 1; string <= 6; string++) {
    const frets = positions.filter((p) => p.string === string).map((p) => p.fret)
    if (frets.length === 0) continue
    const ranges = toRanges(frets)
    const key = JSON.stringify(ranges)
    const selector = selectors.get(key) ?? { strings: [], frets: ranges }
    selector.strings.push(string)
    selectors.set(key, selector)
  }
  return { include: [...selectors.values()] }
}
