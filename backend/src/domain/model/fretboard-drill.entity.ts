export type FretboardTimer =
  | { mode: 'free' }
  | { mode: 'countdown'; seconds: number }
  | { mode: 'beat_pulse'; bpm: number }

export type FretboardAnswerMode =
  | { mode: 'pool_only' }
  | { mode: 'all_chromatic' }
  | { mode: 'multiple_choice'; choiceCount: number }

export type FretboardOnWrongAnswer = 'auto_advance' | 'manual_advance' | 'block_until_correct'

export const CHROMATIC_NOTES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const
export type ChromaticNote = (typeof CHROMATIC_NOTES)[number]

export interface FretboardDrill {
  readonly id: string
  readonly name: string
  readonly fretFrom: number
  readonly fretTo: number
  readonly strings: number[]
  readonly allowedNotes: ChromaticNote[]
  readonly noteCount: number | null
  readonly timer: FretboardTimer
  readonly answerMode: FretboardAnswerMode
  readonly onWrongAnswer: FretboardOnWrongAnswer
  readonly createdAt: Date
  readonly updatedAt: Date
}
