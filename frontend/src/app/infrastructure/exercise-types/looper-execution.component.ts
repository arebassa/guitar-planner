import { Component, Input, Output, EventEmitter } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

/**
 * Minimal placeholder — the full player (Media Source playback, Loop Segment
 * chips/panel, progress bar, playback rate) is specced in
 * specs/ui/looper-execution.spec.md and ships in issue #397/#398. This stub
 * exists only so 'looper' can be safely registered in the
 * ExerciseTypeRegistry now (issue #395, authoring only): every registered
 * type's executionComponent must declare guitarProDisplay/maximized, or
 * ComponentRef.setInput throws NG0303 at runtime the moment a looper
 * exercise is practiced (see exercise-execution-inputs.spec.ts, issue #384).
 */
@Component({
  selector: 'app-looper-execution',
  standalone: true,
  imports: [TranslatePipe, Message],
  template: `<p-message severity="info">{{
    'exercise.looper.execution.not_ready' | translate
  }}</p-message>`,
})
export class LooperExecutionComponent implements ExerciseExecutionComponent {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  start(): void {
    // No playback yet — see class doc.
  }

  finish(): void {
    this.completed.emit(null)
  }
}
