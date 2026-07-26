import { Component, OnInit, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { DashboardService } from '../../application/dashboard.service'
import { PracticeService } from '../../application/practice.service'
import { WeeklyGoalComponent } from './weekly-goal.component'
import { ActivePracticeComponent } from './active-practice.component'
import type { DashboardData } from '../../domain/dashboard'
import type { Practice } from '../../domain/practice'
import { localDateStr } from '../shared/date-utils'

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
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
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
      .scheduled-card {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        padding: 14px 18px;
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 8px;
      }
      .scheduled-card__body {
        flex: 1;
      }
      .scheduled-card__label-pill {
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
      .scheduled-card__name {
        font-size: 14px;
        font-weight: 700;
        color: var(--text);
        margin-bottom: 2px;
      }
      .scheduled-card__meta {
        font-size: 13px;
        color: var(--text-color-secondary);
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

          @if (todayPractices().length > 0) {
            <div>
              <p class="section-label">{{ 'session.today' | translate }}</p>
              @for (p of todayPractices(); track p.id) {
                <div class="scheduled-card">
                  <div class="scheduled-card__body">
                    @if (p.label) {
                      <span class="scheduled-card__label-pill">{{ p.label }}</span>
                    }
                    @if (p.snapshotTemplateName) {
                      <div class="scheduled-card__name">{{ p.snapshotTemplateName }}</div>
                    }
                    <div class="scheduled-card__meta">
                      {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }} —
                      {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}
                    </div>
                  </div>
                  <p-button
                    [label]="'practice.start' | translate"
                    icon="pi pi-play"
                    size="small"
                    [disabled]="!!data()!.activePractice"
                    (onClick)="onStart(p)"
                  />
                </div>
              }
            </div>
          }

          @if (data()!.tip) {
            <div class="tip-card">
              <span class="tip-icon">💡</span>
              <div class="tip-body">
                <div class="tip-label">{{ 'tip.label' | translate }}</div>
                <div class="tip-content" [innerHTML]="data()!.tip!.content"></div>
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
  private readonly practiceSvc = inject(PracticeService)
  protected readonly router = inject(Router)

  protected readonly data = signal<DashboardData | null>(null)
  protected readonly todayPractices = signal<Practice[]>([])
  protected readonly loading = signal(true)

  async ngOnInit(): Promise<void> {
    try {
      const today = localDateStr(new Date())
      const [dashboardData, scheduled] = await Promise.all([
        this.svc.get(),
        this.practiceSvc.getByDate(today),
      ])
      this.data.set(dashboardData)
      const activeId = dashboardData.activePractice?.id
      this.todayPractices.set(scheduled.filter((p) => p.state === 'pending' && p.id !== activeId))
    } finally {
      this.loading.set(false)
    }
  }

  onResume(practice: Practice): void {
    void this.router.navigate(['/practices', practice.id, 'execute'])
  }

  async onStart(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    void this.router.navigate(['/practices', started.id, 'execute'])
  }
}
