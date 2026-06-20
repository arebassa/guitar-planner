import { Component, input, computed } from '@angular/core'
import { DecimalPipe } from '@angular/common'
import { TranslatePipe } from '@ngx-translate/core'
import type { WeeklyStats } from '../../domain/dashboard'

@Component({
  selector: 'app-weekly-goal',
  standalone: true,
  imports: [TranslatePipe, DecimalPipe],
  styles: [
    `
      .goal-card {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 20px 24px;
      }
      .goal-header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        margin-bottom: 14px;
      }
      .goal-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--text-secondary);
      }
      .goal-count {
        font-size: 13px;
        color: var(--text-muted);
      }
      .bar-track {
        height: 10px;
        background: #f0ebe4;
        border-radius: 10px;
        overflow: hidden;
        display: flex;
      }
      .bar-completed {
        background: var(--success);
        height: 100%;
        border-radius: 10px 0 0 10px;
        transition: width 0.4s ease;
      }
      .bar-partial {
        background: var(--warning);
        height: 100%;
        transition: width 0.4s ease;
      }
      .bar-completed.full {
        border-radius: 10px;
      }
      .legend {
        display: flex;
        gap: 16px;
        margin-top: 10px;
      }
      .legend-item {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--text-muted);
      }
      .legend-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
      }
    `,
  ],
  template: `
    <div class="goal-card">
      <div class="goal-header">
        <span class="goal-title">{{ 'dashboard.weekly_goal' | translate }}</span>
        <span class="goal-count">
          {{ effectiveTotal() | number: '1.1-1' }} / {{ stats().goal }}
          {{ 'dashboard.practices' | translate }}
        </span>
      </div>
      <div class="bar-track">
        <div
          class="bar-completed"
          [class.full]="partialPct() === 0"
          [style.width.%]="completedPct()"
        ></div>
        <div class="bar-partial" [style.width.%]="partialPct()"></div>
      </div>
      <div class="legend">
        <span class="legend-item">
          <span class="legend-dot" style="background:var(--success)"></span>
          {{ stats().completed }} {{ 'dashboard.completed' | translate }}
        </span>
        @if (stats().partial > 0) {
          <span class="legend-item">
            <span class="legend-dot" style="background:var(--warning)"></span>
            {{ stats().partial }} {{ 'dashboard.partial' | translate }}
          </span>
        }
      </div>
    </div>
  `,
})
export class WeeklyGoalComponent {
  readonly stats = input.required<WeeklyStats>()

  protected readonly effectiveTotal = computed(
    () => this.stats().completed + this.stats().partialWeight,
  )

  protected readonly completedPct = computed(() =>
    this.stats().goal > 0 ? Math.min(100, (this.stats().completed / this.stats().goal) * 100) : 0,
  )

  protected readonly partialPct = computed(() => {
    if (this.stats().goal <= 0) return 0
    const raw = (this.stats().partialWeight / this.stats().goal) * 100
    return Math.min(100 - this.completedPct(), raw)
  })
}
