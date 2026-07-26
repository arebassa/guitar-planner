import { Component, input, output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import type { Practice } from '../../domain/practice'

@Component({
  selector: 'app-active-practice',
  standalone: true,
  imports: [TranslatePipe, Button],
  styles: [
    `
      .active-card {
        background: var(--surface-card);
        border: 1.5px solid var(--primary-color);
        border-radius: var(--radius-lg);
        padding: 18px 22px;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .active-icon {
        font-size: 28px;
        flex-shrink: 0;
      }
      .active-body {
        flex: 1;
      }
      .active-label {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        color: var(--primary);
        margin-bottom: 4px;
      }
      .active-label-pill {
        display: inline-block;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
        border-radius: 3px;
        padding: 1px 6px;
        margin-bottom: 4px;
      }
      .active-name {
        font-size: 14px;
        font-weight: 700;
        color: var(--text);
        margin-bottom: 2px;
      }
      .active-info {
        font-size: 14px;
        color: var(--text);
        font-weight: 500;
      }
      .active-meta {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 2px;
      }
    `,
  ],
  template: `
    <div class="active-card">
      <span class="active-icon">{{ practice().state === 'paused' ? '⏸' : '▶️' }}</span>
      <div class="active-body">
        <div class="active-label">
          {{
            practice().state === 'paused'
              ? ('dashboard.active.paused' | translate)
              : ('dashboard.active.in_progress' | translate)
          }}
        </div>
        @if (practice().label) {
          <span class="active-label-pill">{{ practice().label }}</span>
        }
        @if (practice().snapshotTemplateName) {
          <div class="active-name">{{ practice().snapshotTemplateName }}</div>
        }
        <div class="active-info">
          {{ doneCount() }}/{{ practice().plannedExercises.length }}
          {{ 'dashboard.active.exercises' | translate }}
        </div>
        <div class="active-meta">{{ practice().totalDurationMinutes }} min</div>
      </div>
      <p-button
        [label]="'dashboard.active.resume' | translate"
        (onClick)="resume.emit(practice())"
      />
    </div>
  `,
})
export class ActivePracticeComponent {
  readonly practice = input.required<Practice>()
  readonly resume = output<Practice>()

  protected doneCount(): number {
    return this.practice().plannedExercises.filter((pe) => pe.state !== 'pending').length
  }
}
