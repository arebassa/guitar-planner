import { Component, Input, Output, EventEmitter } from '@angular/core'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

/**
 * Execution component for the `free` exercise type. No interactive content —
 * the exercise is practiced without on-screen guidance (instructions and the
 * success criterion are already shown by the shared execution shell).
 * Nothing to render at all; finishing is triggered from the shared shell.
 * See ADR-0042, ADR-0044.
 */
@Component({
  selector: 'app-free-execution',
  standalone: true,
  template: ``,
})
export class FreeExecutionComponent implements ExerciseExecutionComponent {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  start(): void {
    // No timer/quiz of its own — the shared exercise duration countdown
    // (gated on Empezar at the page level) is all that applies here.
  }

  finish(): void {
    this.completed.emit(null)
  }
}
