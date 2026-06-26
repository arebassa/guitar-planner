export interface ScaleType {
  readonly id: string
  readonly name: string
  readonly intervals: number[] // semitones 0–11, always includes 0, sorted ascending
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface ScaleTypeWithCount extends ScaleType {
  readonly scaleCount: number
}

export function validateIntervals(intervals: unknown): intervals is number[] {
  if (!Array.isArray(intervals)) return false
  if (intervals.length < 1) return false
  if (!intervals.includes(0)) return false
  for (const v of intervals) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 11) return false
  }
  const sorted = [...intervals].sort((a, b) => a - b)
  for (let i = 0; i < intervals.length; i++) {
    if (intervals[i] !== sorted[i]) return false
  }
  return true
}
