import { Component, Input, Output, EventEmitter } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings } from '../../domain/user-settings'

/**
 * Execution component for the `free` exercise type. No interactive content —
 * the exercise is practiced without on-screen guidance (instructions and the
 * success criterion are already shown by the shared execution shell). Its
 * only job is a "finish" trigger. See ADR-0042.
 */
@Component({
  selector: 'app-free-execution',
  standalone: true,
  imports: [TranslatePipe, Button],
  styles: [
    `
      .free-execution {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 200px;
        padding: 32px;
      }
    `,
  ],
  template: `
    <div class="free-execution">
      <p-button [label]="'free.execution.finish' | translate" (onClick)="onFinish()" />
    </div>
  `,
})
export class FreeExecutionComponent implements ExerciseExecutionComponent {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  onFinish(): void {
    this.completed.emit(null)
  }
}
