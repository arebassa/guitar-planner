import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { FretboardNotesScreenRendererComponent } from '../exercises/fretboard-notes-screen-renderer.component'
import { FretboardNotesPdfRendererComponent } from '../exercises/fretboard-notes-pdf-renderer.component'

export const FRETBOARD_NOTES_TYPE_ID = 'fretboard_notes' as const

export class FretboardNotesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FRETBOARD_NOTES_TYPE_ID
  readonly screenComponent = FretboardNotesScreenRendererComponent
  readonly pdfComponent = FretboardNotesPdfRendererComponent

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      fretFrom: 0,
      fretTo: 12,
      strings: [1, 2, 3, 4, 5, 6],
      allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
      noteCount: 20,
      timer: { mode: 'free' },
      answerMode: { mode: 'pool_only' },
      onWrongAnswer: 'auto_advance',
    }
  }
}
