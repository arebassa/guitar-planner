import { Component, OnInit, inject, signal, input, output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { PracticeService } from '../../application/practice.service'
import type { PracticeHistoryItem } from '../../domain/practice'

@Component({
  selector: 'app-practice-history-detail',
  standalone: true,
  imports: [TranslatePipe, Button, Tag],
  styles: [
    `
      .detail-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
      }
      .back-btn {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        color: var(--text-secondary);
        padding: 4px 8px;
        border-radius: var(--radius-sm);
      }
      .back-btn:hover {
        background: var(--bg-hover);
      }
      .detail-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--text);
      }
      .duration-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: 12px;
        margin-bottom: 24px;
      }
      .duration-cell {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 16px;
        text-align: center;
      }
      .duration-value {
        font-size: 20px;
        font-weight: 700;
        color: var(--primary);
      }
      .duration-label {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 4px;
      }
      .ex-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .ex-row {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 18px;
        display: flex;
        align-items: flex-start;
        gap: 14px;
      }
      .ex-state-icon {
        font-size: 18px;
        margin-top: 2px;
        flex-shrink: 0;
      }
      .ex-body {
        flex: 1;
        min-width: 0;
      }
      .ex-name {
        font-weight: 600;
        color: var(--text);
        font-size: 14px;
      }
      .ex-meta {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 3px;
      }
      .ex-execution {
        margin-top: 8px;
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
      }
      .exec-chip {
        background: var(--primary-pale);
        color: var(--primary-color);
        border-radius: 20px;
        padding: 2px 10px;
        font-size: 12px;
        font-weight: 500;
        border: 1px solid rgba(34, 211, 238, 0.2);
      }
      .exec-chip.neutral {
        background: var(--surface-hover);
        color: var(--text-color-secondary);
        border-color: var(--surface-border);
      }
      .exec-chip.success {
        background: var(--success-pale);
        color: var(--success-color);
        border-color: rgba(74, 222, 128, 0.2);
      }
      .exec-chip.danger {
        background: var(--danger-pale);
        color: var(--danger-color);
        border-color: rgba(248, 113, 113, 0.2);
      }
      /* Written in the rich text editor; bound through Angular's sanitiser. */
      .journal {
        margin-top: 8px;
        font-size: 13px;
        color: var(--text-color);
        overflow-wrap: anywhere;
      }
      .journal ::ng-deep p {
        margin: 0 0 4px;
      }
      .journal ::ng-deep img {
        max-width: 100%;
      }
      .session-journal {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 18px;
        margin-bottom: 24px;
      }
      .section-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-secondary);
        margin-bottom: 10px;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="detail-header">
        <p-button
          icon="pi pi-arrow-left"
          severity="secondary"
          [outlined]="true"
          [rounded]="true"
          (onClick)="back.emit()"
        />
        <span class="detail-title">{{ 'history.detail.title' | translate }}</span>
        @if (practice()) {
          <p-tag
            [value]="'practice.state.' + practice()!.state | translate"
            [severity]="stateSeverity(practice()!.state)"
          />
        }
      </div>

      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (practice()) {
        <div class="duration-grid">
          <div class="duration-cell">
            <div class="duration-value">{{ formatSecs(practice()!.totalSessionDuration) }}</div>
            <div class="duration-label">{{ 'history.duration.session' | translate }}</div>
          </div>
          <div class="duration-cell">
            <div class="duration-value">
              {{ formatSecs(practice()!.effectivePracticeDuration) }}
            </div>
            <div class="duration-label">{{ 'history.duration.effective' | translate }}</div>
          </div>
          <div class="duration-cell">
            <div class="duration-value">{{ formatSecs(practice()!.plannedRestTime) }}</div>
            <div class="duration-label">{{ 'history.duration.rest' | translate }}</div>
          </div>
          <div class="duration-cell">
            <div class="duration-value">{{ formatSecs(practice()!.manualPauseTime) }}</div>
            <div class="duration-label">{{ 'history.duration.pause' | translate }}</div>
          </div>
        </div>

        @if (hasText(practice()!.notes)) {
          <div class="session-journal" data-testid="session-notes">
            <p class="section-label">{{ 'history.notes.session' | translate }}</p>
            <div class="journal" [innerHTML]="practice()!.notes"></div>
          </div>
        }

        <p class="section-label">{{ 'history.exercises' | translate }}</p>
        <div class="ex-list">
          @for (pe of practice()!.plannedExercises; track pe.id) {
            <div class="ex-row">
              <span class="ex-state-icon">{{ stateIcon(pe.state) }}</span>
              <div class="ex-body">
                <div class="ex-name">{{ pe.snapshotExerciseName }}</div>
                <div class="ex-meta">
                  {{ pe.snapshotCategoryName }}
                  @if (pe.snapshotVariationName) {
                    · {{ pe.snapshotVariationName }}
                  }
                </div>
                <div class="ex-meta" data-testid="exercise-durations">
                  {{ 'history.duration.planned' | translate }}:
                  @if (pe.plannedDurationMode === 'indefinite') {
                    {{ 'history.duration.unlimited' | translate }}
                  } @else {
                    {{ formatSecs(pe.plannedDurationSeconds) }}
                  }
                  @if (pe.state === 'performed') {
                    · {{ 'history.duration.actual' | translate }}:
                    @if (pe.execution?.durationSeconds == null) {
                      {{ 'history.duration.unknown' | translate }}
                    } @else {
                      {{ formatSecs(pe.execution!.durationSeconds!) }}
                    }
                  }
                </div>
                @if (pe.state === 'performed' && pe.execution) {
                  <div class="ex-execution">
                    <span class="exec-chip">★ {{ pe.execution.rating }}/5</span>
                    @if (pe.execution.actualBpm) {
                      <span class="exec-chip">{{ pe.execution.actualBpm }} BPM</span>
                    }
                    @if (pe.execution.criteriaMet === true) {
                      <span class="exec-chip success"
                        >✓ {{ 'history.criterion.met' | translate }}</span
                      >
                    } @else if (pe.execution.criteriaMet === false) {
                      <span class="exec-chip danger"
                        >✗ {{ 'history.criterion.not_met' | translate }}</span
                      >
                    }
                  </div>
                  @if (hasText(pe.execution.notes)) {
                    <div
                      class="journal"
                      data-testid="exercise-notes"
                      [innerHTML]="pe.execution.notes"
                    ></div>
                  }
                } @else if (pe.state !== 'performed') {
                  <div class="ex-execution">
                    <span class="exec-chip neutral">{{
                      'planned_exercise.state.' + pe.state | translate
                    }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class PracticeHistoryDetailComponent implements OnInit {
  readonly practiceId = input.required<string>()
  readonly back = output<void>()

  private readonly svc = inject(PracticeService)

  protected readonly practice = signal<PracticeHistoryItem | null>(null)
  protected readonly loading = signal(true)

  async ngOnInit(): Promise<void> {
    try {
      const p = await this.svc.getById(this.practiceId())
      this.practice.set(p)
    } finally {
      this.loading.set(false)
    }
  }

  protected stateSeverity(state: string): 'success' | 'warn' | 'secondary' {
    if (state === 'completed') return 'success'
    if (state === 'partially_completed') return 'warn'
    return 'secondary'
  }

  protected stateIcon(state: string): string {
    if (state === 'performed') return '✓'
    if (state === 'skipped') return '→'
    if (state === 'not_performed') return '○'
    return '○'
  }

  /** The editor leaves markup behind (an empty paragraph) when nothing was written. */
  protected hasText(html: string | null | undefined): boolean {
    return !!html && (/<img/i.test(html) || html.replace(/<[^>]*>|&nbsp;/g, '').trim() !== '')
  }

  protected formatSecs(secs: number): string {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }
}
