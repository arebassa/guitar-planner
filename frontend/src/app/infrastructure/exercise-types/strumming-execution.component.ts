import { Component, Input, Output, EventEmitter, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { StrummingPatternDiagramComponent } from '../shared/strumming-pattern-diagram.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings } from '../../domain/user-settings'

/**
 * Execution component for the `strumming` exercise type. Self-sufficient —
 * loads its own StrummingPattern from `payload` (v2 library reference or v1
 * embedded fields). Owns its own "finish" trigger. See ADR-0042.
 */
@Component({
  selector: 'app-strumming-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message, StrummingPatternDiagramComponent],
  styles: [
    `
      .strumming-execution {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 24px;
        padding: 32px;
      }
      .strumming-execution__footer {
        display: flex;
        justify-content: center;
      }
    `,
  ],
  template: `
    <div class="strumming-execution">
      @if (strummingPattern(); as pattern) {
        <app-strumming-pattern-diagram [pattern]="pattern" [showLegend]="true" />
      }
      @if (loadError()) {
        <p-message severity="error">
          {{ 'strumming.execution.load_error' | translate }}
        </p-message>
      }
      <div class="strumming-execution__footer">
        <p-button [label]="'strumming.execution.finish' | translate" (onClick)="onFinish()" />
      </div>
    </div>
  `,
})
export class StrummingExecutionComponent implements ExerciseExecutionComponent, OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly strummingSvc = inject(StrummingPatternService)

  readonly strummingPattern = signal<StrummingPattern | null>(null)
  readonly loadError = signal(false)

  async ngOnInit(): Promise<void> {
    const payload = this.payload
    if (payload['version'] === 2 && typeof payload['strummingPatternId'] === 'string') {
      try {
        this.strummingPattern.set(await this.strummingSvc.getById(payload['strummingPatternId']))
      } catch {
        this.loadError.set(true)
      }
      return
    }
    if (Array.isArray(payload['pattern'])) {
      this.strummingPattern.set(this.adaptEmbeddedStrumming(payload))
      return
    }
    this.loadError.set(true)
  }

  onFinish(): void {
    this.completed.emit(null)
  }

  private adaptEmbeddedStrumming(payload: Record<string, unknown>): StrummingPattern {
    return {
      id: '',
      name: '',
      timeSignature: (payload['timeSignature'] as string) ?? '4/4',
      subdivision: (payload['subdivision'] as string) ?? 'eighth',
      bars: (payload['bars'] as number) ?? 1,
      generationMode: (payload['generationMode'] as string) ?? 'fixed',
      pattern: (payload['pattern'] as StrummingPattern['pattern']) ?? [],
      randomConstraints: (payload['randomConstraints'] as Record<string, unknown> | null) ?? null,
      createdAt: '',
      updatedAt: '',
    }
  }
}
