import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { PracticeExecutionOrchestrator } from '../practices/practice-execution-orchestrator'

/**
 * Full-screen Pre-Start Countdown overlay (issue #386, ADR-0049) — shown
 * after the student presses "Empezar" when the Practice Template configures
 * `preStartCountdownSeconds`, before the exercise type's own `start()` is
 * called. Reuses the same ring geometry/math as the Rest countdown ring
 * (`PracticeExecutionOrchestrator.ringDashOffset`), scaled up and put on a
 * near-opaque full-viewport backdrop for maximum visibility. Skippable by
 * tapping anywhere on the overlay.
 */
@Component({
  selector: 'app-start-countdown-overlay',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .start-countdown-overlay {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 24px;
        background: rgba(15, 23, 42, 0.94);
        cursor: pointer;
      }

      .start-countdown-overlay__ring {
        position: relative;
        width: 320px;
        height: 320px;
      }

      .start-countdown-overlay__svg {
        width: 320px;
        height: 320px;
        transform: rotate(-90deg);
      }

      .start-countdown-overlay__track {
        fill: none;
        stroke: var(--surface-border);
        stroke-width: 10;
      }

      .start-countdown-overlay__fill {
        fill: none;
        stroke: var(--primary-color);
        stroke-width: 10;
        stroke-linecap: round;
        stroke-dasharray: 339.3;
        transition: stroke-dashoffset 1s linear;
      }

      .start-countdown-overlay__number {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 8rem;
        font-weight: 700;
        color: var(--text-color);
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }

      .start-countdown-overlay__hint {
        font-size: var(--text-base);
        color: var(--text-color-secondary);
        margin: 0;
      }

      @media (max-width: 479px) {
        .start-countdown-overlay__ring,
        .start-countdown-overlay__svg {
          width: 220px;
          height: 220px;
        }

        .start-countdown-overlay__number {
          font-size: 5rem;
        }
      }
    `,
  ],
  template: `
    <div
      class="start-countdown-overlay"
      role="button"
      tabindex="0"
      [attr.aria-label]="'execution.pre_start_countdown.skip' | translate"
      (click)="skip.emit()"
      (keydown.enter)="skip.emit()"
      (keydown.space)="skip.emit()"
    >
      <div class="start-countdown-overlay__ring">
        <svg class="start-countdown-overlay__svg" viewBox="0 0 120 120">
          <circle class="start-countdown-overlay__track" cx="60" cy="60" r="54" />
          <circle
            class="start-countdown-overlay__fill"
            cx="60"
            cy="60"
            r="54"
            [style.stroke-dashoffset]="dashOffset()"
          />
        </svg>
        <span class="start-countdown-overlay__number">{{ remaining }}</span>
      </div>
      <p class="start-countdown-overlay__hint">
        {{ 'execution.pre_start_countdown.hint' | translate }}
      </p>
    </div>
  `,
})
export class StartCountdownOverlayComponent {
  @Input({ required: true }) remaining!: number
  @Input({ required: true }) total!: number
  @Output() readonly skip = new EventEmitter<void>()

  private readonly orchestrator = new PracticeExecutionOrchestrator()

  // Plain method, not computed() — remaining/total are classic @Input()
  // properties, not signals (same reasoning as CriterionProgressRingComponent).
  protected dashOffset(): number {
    const percent = this.orchestrator.restRingPercent(this.remaining, this.total)
    return this.orchestrator.ringDashOffset(percent)
  }
}
