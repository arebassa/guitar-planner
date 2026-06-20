import { Component, input, computed } from '@angular/core'
import { DecimalPipe } from '@angular/common'
import { TranslatePipe } from '@ngx-translate/core'
import { ProgressBar } from 'primeng/progressbar'
import { Tag } from 'primeng/tag'
import type { WeeklyStats } from '../../domain/dashboard'

@Component({
  selector: 'app-weekly-goal',
  standalone: true,
  imports: [TranslatePipe, DecimalPipe, ProgressBar, Tag],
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
      .legend {
        display: flex;
        gap: 12px;
        margin-top: 10px;
        align-items: center;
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
      <p-progressbar [value]="progressPct()" [showValue]="false" style="height:10px" />
      <div class="legend">
        <p-tag
          [value]="stats().completed + ' ' + ('dashboard.completed' | translate)"
          severity="success"
        />
        @if (stats().partial > 0) {
          <p-tag
            [value]="stats().partial + ' ' + ('dashboard.partial' | translate)"
            severity="warn"
          />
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

  protected readonly progressPct = computed(() => {
    if (this.stats().goal <= 0) return 0
    return Math.min(100, (this.effectiveTotal() / this.stats().goal) * 100)
  })
}
