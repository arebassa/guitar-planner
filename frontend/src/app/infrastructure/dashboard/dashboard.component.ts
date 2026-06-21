import { Component, OnInit, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { DashboardService } from '../../application/dashboard.service'
import { ActivePracticeService } from '../../application/active-practice.service'
import { WeeklyGoalComponent } from './weekly-goal.component'
import { ActivePracticeComponent } from './active-practice.component'
import type { DashboardData } from '../../domain/dashboard'
import type { Practice } from '../../domain/practice'

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [TranslatePipe, Button, WeeklyGoalComponent, ActivePracticeComponent],
  styles: [
    `
      .dashboard-sections {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .section-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-secondary);
        margin-bottom: 10px;
      }
      .tip-card {
        background: linear-gradient(135deg, var(--primary-pale) 0%, #fff8f0 100%);
        border: 1px solid rgba(193, 125, 60, 0.2);
        border-radius: var(--radius-lg);
        padding: 18px 22px;
        display: flex;
        align-items: flex-start;
        gap: 14px;
      }
      .tip-icon {
        font-size: 22px;
        flex-shrink: 0;
        margin-top: 2px;
      }
      .tip-body {
        flex: 1;
      }
      .tip-label {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        color: var(--primary);
        margin-bottom: 6px;
      }
      .tip-content {
        font-size: 14px;
        line-height: 1.6;
        color: var(--text);
      }
      .pending-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--primary-pale);
        border: 1px solid rgba(193, 125, 60, 0.2);
        border-radius: var(--radius);
        padding: 10px 16px;
        font-size: 14px;
        color: var(--primary);
        font-weight: 500;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'dashboard.title' | translate }}</h1>
      </div>

      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (data()) {
        <div class="dashboard-sections">
          <app-weekly-goal [stats]="data()!.weeklyGoal" />

          @if (data()!.activePractice) {
            <div>
              <p class="section-label">{{ 'dashboard.active.section' | translate }}</p>
              <app-active-practice
                [practice]="data()!.activePractice!"
                (resume)="onResume($event)"
              />
            </div>
          }

          @if (data()!.tip) {
            <div class="tip-card">
              <span class="tip-icon">💡</span>
              <div class="tip-body">
                <div class="tip-label">{{ 'tip.label' | translate }}</div>
                <p class="tip-content">{{ data()!.tip!.content }}</p>
              </div>
            </div>
          }

          <div>
            <div class="section-header" style="margin-bottom:12px">
              <p class="section-label" style="margin-bottom:0">
                {{ 'dashboard.pending.section' | translate }}
                @if (data()!.pendingCount > 0) {
                  <span class="badge badge-neutral" style="margin-left:8px">
                    {{ data()!.pendingCount }}
                  </span>
                }
              </p>
              <p-button
                [label]="'dashboard.pending.manage' | translate"
                size="small"
                (onClick)="router.navigate(['/practices'])"
              />
            </div>
            @if (data()!.pendingCount === 0) {
              <div class="empty-state" style="padding:24px">
                <p>{{ 'dashboard.pending.empty' | translate }}</p>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly svc = inject(DashboardService)
  private readonly activePracticeSvc = inject(ActivePracticeService)
  protected readonly router = inject(Router)

  protected readonly data = signal<DashboardData | null>(null)
  protected readonly loading = signal(true)

  async ngOnInit(): Promise<void> {
    try {
      this.data.set(await this.svc.get())
    } finally {
      this.loading.set(false)
    }
  }

  onResume(practice: Practice): void {
    this.activePracticeSvc.start(practice)
  }
}
