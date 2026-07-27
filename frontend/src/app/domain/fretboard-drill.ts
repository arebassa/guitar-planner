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

export const ENHARMONIC_LABEL: Record<string, string> = {
  'C#': 'C# / Db',
  'D#': 'D# / Eb',
  'F#': 'F# / Gb',
  'G#': 'G# / Ab',
  'A#': 'A# / Bb',
}

export const NATURAL_NOTES: ChromaticNote[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

export interface FretboardDrill {
  id: string
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: ChromaticNote[]
  noteCount: number | null
  timer: FretboardTimer
  answerMode: FretboardAnswerMode
  onWrongAnswer: FretboardOnWrongAnswer
  createdAt: string
  updatedAt: string
}
