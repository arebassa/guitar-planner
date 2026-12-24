import type { ContentSource } from '../model/content-source.js'
import type { StrummingPattern, PatternCell } from '../model/strumming-pattern.entity.js'

export interface CreateStrummingPatternData {
  source?: ContentSource
  name: string
  timeSignature: string
  subdivision: string
  bars: number
  generationMode: string
  pattern: PatternCell[]
  randomConstraints?: Record<string, unknown> | null
}

export interface UpdateStrummingPatternData {
  name?: string
  timeSignature?: string
  subdivision?: string
  bars?: number
  generationMode?: string
  pattern?: PatternCell[]
  randomConstraints?: Record<string, unknown> | null
}

export interface StrummingPatternRepository {
  create(data: CreateStrummingPatternData): Promise<StrummingPattern>
  findAll(): Promise<StrummingPattern[]>
  findById(id: string): Promise<StrummingPattern | null>
  update(id: string, data: UpdateStrummingPatternData): Promise<StrummingPattern>
  delete(id: string): Promise<void>
}
