import type { Practice } from '../model/practice.entity.js'

export interface ExecuteData {
  rating: number
  actualBpm?: number | null
  criteriaMet?: boolean | null
  notes?: string | null
  durationSeconds?: number | null
  checklistResults?: { text: string; met: boolean }[] | null
}

export interface CompleteData {
  overallRating?: number | null
  notes?: string | null
}

export interface ExecutionRepository {
  findById(id: string): Promise<Practice | null>
  findActive(): Promise<Practice | null>
  start(id: string): Promise<Practice>
  pause(id: string): Promise<void>
  resume(id: string): Promise<void>
  execute(practiceId: string, pexId: string, data: ExecuteData): Promise<Practice>
  skip(practiceId: string, pexId: string): Promise<Practice>
  complete(id: string, data?: CompleteData): Promise<Practice>
  endRest(practiceId: string, skipped?: boolean): Promise<void>
}
