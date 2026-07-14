import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { FretboardNotesScreenRendererComponent } from '../exercises/fretboard-notes-screen-renderer.component'
import { FretboardNotesPdfRendererComponent } from '../exercises/fretboard-notes-pdf-renderer.component'
import { FretboardNotesExecutionComponent } from '../exercises/fretboard-notes-execution.component'

export const FRETBOARD_NOTES_TYPE_ID = 'fretboard_notes' as const

export class FretboardNotesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FRETBOARD_NOTES_TYPE_ID
  readonly screenComponent = FretboardNotesScreenRendererComponent
  readonly pdfComponent = FretboardNotesPdfRendererComponent
  readonly executionComponent = FretboardNotesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, fretboardDrillId: '' }
  }
}
