import { Component, Input } from '@angular/core'
import { PracticeExecutionOrchestrator } from '../practices/practice-execution-orchestrator'

/**
 * "current / goal" display wrapped in a circular progress ring — shared by
 * app-criterion-counter and app-criterion-consecutive (issue #353). Reuses
 * the exact SVG geometry (viewBox, radius) of the rest-countdown ring in
 * practice-execution-page.component.ts so PracticeExecutionOrchestrator's
 * ringDashOffset()/circumference math applies unchanged — only the
 * rendered size differs, via CSS width/height on the SVG.
 */
@Component({
  selector: 'app-criterion-progress-ring',
  standalone: true,
  styles: [
    `
      .criterion-ring {
        position: relative;
        width: 96px;
        height: 96px;
      }
      .criterion-ring__backdrop {
        fill: var(--surface-ground);
        stroke: none;
      }
      .criterion-ring__svg {
        width: 96px;
        height: 96px;
        transform: rotate(-90deg);
      }
      .criterion-ring__track {
        fill: none;
        stroke: var(--surface-border);
        stroke-width: 6;
      }
      .criterion-ring__fill {
        fill: none;
        stroke: var(--primary-color);
        stroke-width: 6;
        stroke-linecap: round;
        stroke-dasharray: 339.3;
        transition:
          stroke-dashoffset 0.3s ease,
          stroke 0.3s ease;
      }
      .criterion-ring--reached .criterion-ring__fill {
        stroke: var(--success-color);
      }
      .criterion-ring__display {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        align-items: baseline;
        gap: 6px;
        font-size: var(--text-xl);
        font-weight: 700;
      }
      .criterion-ring__value {
        color: var(--text-color);
        transition: color 0.2s;
      }
      .criterion-ring--reached .criterion-ring__value {
        color: var(--success-color);
      }
      .criterion-ring__separator,
      .criterion-ring__goal {
        color: var(--text-color-secondary);
        font-size: var(--text-base);
      }

      .criterion-ring--compact,
      .criterion-ring--compact .criterion-ring__svg {
        width: 72px;
        height: 72px;
      }

      .criterion-ring--compact .criterion-ring__track,
      .criterion-ring--compact .criterion-ring__fill {
        stroke-width: 6;
      }

      .criterion-ring--compact .criterion-ring__value,
      .criterion-ring--compact .criterion-ring__separator,
      .criterion-ring--compact .criterion-ring__goal {
        font-size: var(--text-lg);
      }
    `,
  ],
  template: `
    <div
      class="criterion-ring"
      [class.criterion-ring--reached]="reached"
      [class.criterion-ring--compact]="size === 'compact'"
    >
      <svg class="criterion-ring__svg" viewBox="0 0 120 120">
        <!-- r=57 (track's r=54 + half its 6 stroke-width) so this filled
             backdrop reaches exactly the track's outer edge — matching it
             precisely avoids the halo of page background peeking through
             between the backdrop and the stroke that an equal-radius fill
             (or a background on the outer div, which doesn't line up with
             the SVG's inset circle geometry at all) would leave visible. -->
        <circle class="criterion-ring__backdrop" cx="60" cy="60" r="57" />
        <circle class="criterion-ring__track" cx="60" cy="60" r="54" />
        <circle
          class="criterion-ring__fill"
          cx="60"
          cy="60"
          r="54"
          [style.stroke-dashoffset]="dashOffset()"
        />
      </svg>
      <div class="criterion-ring__display">
        <span class="criterion-ring__value">{{ current }}</span>
        <span class="criterion-ring__separator">/</span>
        <span class="criterion-ring__goal">{{ goal }}</span>
      </div>
    </div>
  `,
})
export class CriterionProgressRingComponent {
  @Input({ required: true }) current!: number
  @Input({ required: true }) goal!: number
  @Input() reached = false
  @Input() size: 'normal' | 'compact' = 'normal'

  private readonly orchestrator = new PracticeExecutionOrchestrator()

  // Plain getters, not computed() — current/goal are classic @Input()
  // property bindings, not signals, so computed() would never see them
  // change after the first read. Standard change detection re-evaluates
  // these on every CD cycle triggered by the input update instead.
  protected percent(): number {
    if (!this.goal) return 0
    return Math.min(100, (this.current / this.goal) * 100)
  }

  protected dashOffset(): number {
    return this.orchestrator.ringDashOffset(this.percent())
  }
}
