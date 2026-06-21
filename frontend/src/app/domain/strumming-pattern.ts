export type StrokeType = 'down' | 'up' | 'muted' | 'accent_down' | 'accent_up' | 'rest'

export interface PatternCell {
  beat: number
  stroke: StrokeType
}

export interface StrummingPattern {
  id: string
  name: string
  timeSignature: string
  subdivision: string
  bars: number
  generationMode: string
  pattern: PatternCell[]
  randomConstraints: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}
