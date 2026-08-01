import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'

/**
 * Full-screen Instructions Gate overlay (issue #500, ADR-0068) — shown
 * before the exercise's own pre-start configuration screen when the gate
 * applies (Exercise recommendation × student preference, see
 * PracticeExecutionOrchestrator.instructionsGateApplies). Unlike
 * StartCountdownOverlayComponent, not dismissible by tapping the backdrop —
 * accidentally skipping unread instructions with a stray tap would defeat
 * the entire feature, so Saltar and the confirm action are the only ways
 * out, both explicit buttons.
 */
@Component({
  selector: 'app-instructions-gate-overlay',
  standalone: true,
  imports: [TranslatePipe, Button],
  styles: [
    `
      .instructions-gate-overlay {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: rgba(15, 23, 42, 0.94);
      }

      .instructions-gate-overlay__card {
        width: 640px;
        max-width: 100%;
        max-height: 85vh;
        display: flex;
        flex-direction: column;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        padding: 24px;
      }

      .instructions-gate-overlay__title {
        font-size: var(--text-xl);
        font-weight: 600;
        color: var(--text-color);
        margin: 0;
      }

      .instructions-gate-overlay__subtitle {
        font-size: var(--text-sm);
        font-weight: 400;
        color: var(--text-color-secondary);
        margin: 4px 0 0;
      }

      .instructions-gate-overlay__body {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        margin: 16px 0;
        font-size: var(--text-base);
      }

      .instructions-gate-overlay__actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding-top: 16px;
        border-top: 1px solid var(--surface-border);
      }

      @media (max-width: 767px) {
        .instructions-gate-overlay__card {
          max-height: 90vh;
        }

        .instructions-gate-overlay__actions {
          flex-direction: column-reverse;
        }

        .instructions-gate-overlay__actions .p-button {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <div class="instructions-gate-overlay">
      <div class="instructions-gate-overlay__card">
        <h2 class="instructions-gate-overlay__title">{{ exerciseName }}</h2>
        <h3 class="instructions-gate-overlay__subtitle">
          {{ 'execution.instructions_gate.subtitle' | translate }}
        </h3>

        <div class="instructions-gate-overlay__body rich-text" [innerHTML]="instructionsHtml"></div>

        <div class="instructions-gate-overlay__actions">
          <p-button
            [text]="true"
            severity="secondary"
            [label]="'execution.action.skip' | translate"
            (onClick)="skip.emit()"
          />
          <p-button
            [label]="'execution.instructions_gate.confirm' | translate"
            (onClick)="confirmed.emit()"
          />
        </div>
      </div>
    </div>
  `,
})
export class InstructionsGateOverlayComponent {
  @Input({ required: true }) exerciseName!: string
  @Input() instructionsHtml: string | null = null
  @Output() readonly confirmed = new EventEmitter<void>()
  @Output() readonly skip = new EventEmitter<void>()
}
