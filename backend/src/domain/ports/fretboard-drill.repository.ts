import type {
  FretboardDrill,
  FretboardTimer,
  FretboardAnswerMode,
  FretboardOnWrongAnswer,
  ChromaticNote,
} from '../model/fretboard-drill.entity.js'

export interface CreateFretboardDrillData {
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: ChromaticNote[]
  noteCount: number | null
  timer: FretboardTimer
  answerMode: FretboardAnswerMode
  onWrongAnswer: FretboardOnWrongAnswer
}

export type UpdateFretboardDrillData = Partial<CreateFretboardDrillData>

export interface FretboardDrillRepository {
  create(data: CreateFretboardDrillData): Promise<FretboardDrill>
  findAll(q?: string): Promise<FretboardDrill[]>
  findById(id: string): Promise<FretboardDrill | null>
  update(id: string, data: UpdateFretboardDrillData): Promise<FretboardDrill>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
