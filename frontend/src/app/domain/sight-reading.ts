export type SightReadingTimeSignature = '4/4' | '3/4' | '2/4'
export type MelodicContour = 'stepwise' | 'mixed' | 'random'

export interface NoteRangeEntry {
  name?: string // if empty, displayed as "{from}–{to}"
  from: string // written pitch e.g. 'C4'
  to: string // written pitch e.g. 'E4'
}

export interface SightReadingPayload {
  version: 1
  scaleId: string
  scaleFingerId: string
  timeSignature: SightReadingTimeSignature
  barCount: number
  noteFigures: {
    half: boolean
    quarter: boolean
    eighth: boolean
    sixteenth: boolean
  }
  includeRests: boolean
  melodicContour: MelodicContour
  noteRanges: NoteRangeEntry[]
  showPreparationScreen: boolean
}
