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
