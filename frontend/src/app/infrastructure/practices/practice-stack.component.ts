import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'

import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import { ActivePracticeComponent } from '../dashboard/active-practice.component'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'
import { localDateStr } from '../shared/date-utils'

@Component({
  selector: 'app-practice-stack',
  standalone: true,
  imports: [FormsModule, TranslatePipe, RouterLink, Button, Tag, ActivePracticeComponent],
  styles: [
    `
      .session-section {
        margin-bottom: 24px;
      }
      .section-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-color-secondary);
        margin-bottom: 10px;
      }
      .scheduled-card {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        padding: 16px 20px;
        display: flex;
        align-items: center;
        gap: 16px;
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
        margin-bottom: 6px;
      }
      .scheduled-card__name {
        font-size: 15px;
        font-weight: 700;
        color: var(--text-color);
        margin-bottom: 2px;
      }
      .scheduled-card__meta {
        font-size: 13px;
        color: var(--text-color-secondary);
      }
      .empty-state {
        padding: 48px 24px;
        text-align: center;
      }
      .empty-state p {
        color: var(--text-color-secondary);
        margin-bottom: 16px;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'session.title' | translate }}</h1>
      </div>

      @if (activePractice()) {
        <div class="session-section">
          <p class="section-label">{{ 'dashboard.active.section' | translate }}</p>
          <app-active-practice [practice]="activePractice()!" (resume)="navigate($event)" />
        </div>
      }

      @if (todayPractices().length > 0) {
        <div class="session-section">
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
                  @if (p.isOutdated) {
                    <p-tag
                      [value]="'practice.outdated' | translate"
                      severity="warn"
                      icon="pi pi-exclamation-triangle"
                    />
                  }
                </div>
              </div>
              <p-button
                [label]="'practice.start' | translate"
                icon="pi pi-play"
                [disabled]="!!activePractice()"
                (onClick)="start(p)"
              />
            </div>
          }
        </div>
      }

      @if (!activePractice() && todayPractices().length === 0) {
        <div class="empty-state">
          <p>{{ 'session.empty' | translate }}</p>
          <p-button
            [label]="'session.go_to_calendar' | translate"
            [outlined]="true"
            routerLink="/calendar"
          />
        </div>
      }
    </div>
  `,
})
export class PracticeStackComponent implements OnInit {
  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)
  private readonly router = inject(Router)

  readonly activePractice = signal<Practice | null>(null)
  readonly todayPractices = signal<Practice[]>([])
  readonly templates = signal<PracticeTemplate[]>([])
  readonly templateOptions = signal<{ value: string; label: string }[]>([])

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  async start(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    void this.router.navigate(['/practices', started.id, 'execute'])
  }

  navigate(practice: Practice): void {
    void this.router.navigate(['/practices', practice.id, 'execute'])
  }

  private async load(): Promise<void> {
    const today = localDateStr(new Date())
    const [allPending, scheduled] = await Promise.all([
      this.practiceSvc.getPending(),
      this.practiceSvc.getByDate(today),
    ])
    const active = allPending.find((p) => p.state === 'in_progress' || p.state === 'paused') ?? null
    this.activePractice.set(active)
    const pendingScheduled = scheduled.filter((p) => p.state === 'pending' && p.id !== active?.id)
    this.todayPractices.set(pendingScheduled)
  }
}
