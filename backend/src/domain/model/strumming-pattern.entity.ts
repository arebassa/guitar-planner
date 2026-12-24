import type { ContentSource } from './content-source.js'
export interface PatternCell {
  beat: number
  stroke: 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'
}

export interface StrummingPattern {
  readonly id: string
  readonly source: ContentSource
  readonly name: string
  readonly timeSignature: string
  readonly subdivision: string
  readonly bars: number
  readonly generationMode: string
  readonly pattern: PatternCell[]
  readonly randomConstraints: Record<string, unknown> | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

const TIME_SIGNATURES = ['4/4', '3/4', '2/4', '6/8']
const SUBDIVISIONS = ['eighth', 'sixteenth']
const GENERATION_MODES = ['fixed', 'random']
const STROKES = ['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest']

/** `beat` is the 0-based cell of the grid, counted across all bars. */
export function validateStrummingPattern(data: {
  timeSignature: string
  subdivision: string
  bars: number
  generationMode: string
  pattern: PatternCell[]
}): void {
  const fail = (message: string): never => {
    throw Object.assign(new Error(message), { status: 422 })
  }
  const oneOf = (field: string, value: string, allowed: string[]) => {
    if (!allowed.includes(value)) fail(`${field} must be one of: ${allowed.join(', ')}`)
  }
  oneOf('timeSignature', data.timeSignature, TIME_SIGNATURES)
  oneOf('subdivision', data.subdivision, SUBDIVISIONS)
  oneOf('generationMode', data.generationMode, GENERATION_MODES)
  if (!Number.isInteger(data.bars) || data.bars < 1 || data.bars > 8) {
    fail('bars must be an integer between 1 and 8')
  }
  if (!Array.isArray(data.pattern)) fail('pattern must be an array')

  const beatsPerBar = Number(data.timeSignature.split('/')[0])
  const cells = beatsPerBar * (data.subdivision === 'sixteenth' ? 4 : 2) * data.bars
  for (const cell of data.pattern) {
    if (!Number.isInteger(cell?.beat) || cell.beat < 0 || cell.beat >= cells) {
      fail(`pattern beat must be an integer from 0 to ${cells - 1}`)
    }
    oneOf('pattern stroke', cell.stroke, STROKES)
  }
  if (new Set(data.pattern.map((cell) => cell.beat)).size < data.pattern.length) {
    fail('pattern cannot have two strokes on the same beat')
  }
}
