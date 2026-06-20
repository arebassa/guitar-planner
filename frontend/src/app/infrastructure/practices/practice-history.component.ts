import { Component, OnInit, inject, signal, output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { PracticeService } from '../../application/practice.service'
import { PracticeHistoryDetailComponent } from './practice-history-detail.component'
import type { PracticeHistoryItem, PaginatedHistory } from '../../domain/practice'

@Component({
  selector: 'app-practice-history',
  standalone: true,
  imports: [TranslatePipe, PracticeHistoryDetailComponent],
  styles: [
    `
      .history-row {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 14px 18px;
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        cursor: pointer;
        transition:
          border-color 0.15s,
          box-shadow 0.15s;
      }
      .history-row:hover {
        border-color: var(--border-strong);
        box-shadow: var(--shadow-sm);
      }
      .history-date {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-secondary);
        min-width: 90px;
      }
      .history-body {
        flex: 1;
        min-width: 0;
      }
      .history-meta {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 3px;
      }
      .history-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }
      .history-rating {
        font-size: 13px;
        color: var(--text-secondary);
      }
      .pagination {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 16px 0;
      }
      .pagination-info {
        font-size: 13px;
        color: var(--text-muted);
      }
      .list-wrapper {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `,
  ],
  template: `
    @if (selectedId()) {
      <app-practice-history-detail [practiceId]="selectedId()!" (back)="selectedId.set(null)" />
    } @else {
      <div class="page-content">
        <div class="section-header">
          <h1 class="page-title">{{ 'history.title' | translate }}</h1>
        </div>

        @if (loading()) {
          <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
        } @else if (result()?.items?.length === 0) {
          <div class="empty-state">
            <div style="font-size:36px">📋</div>
            <p>{{ 'history.empty' | translate }}</p>
          </div>
        } @else {
          <div class="list-wrapper">
            @for (item of result()!.items; track item.id) {
              <div class="history-row" (click)="selectedId.set(item.id)">
                <div class="history-date">{{ formatDate(item.completedAt) }}</div>
                <div class="history-body">
                  <div class="history-meta">
                    {{ formatSecs(item.effectivePracticeDuration) }}
                    {{ 'history.effective' | translate }}
                    ·
                    {{ doneCount(item) }}/{{ item.plannedExercises.length }}
                    {{ 'history.exercises_done' | translate }}
                  </div>
                </div>
                <div class="history-right">
                  @if (item.overallRating) {
                    <span class="history-rating">★ {{ item.overallRating }}/5</span>
                  }
                  <span class="badge badge-{{ stateBadge(item.state) }}">
                    {{ 'practice.state.' + item.state | translate }}
                  </span>
                  <span style="color:var(--text-muted);font-size:16px">›</span>
                </div>
              </div>
            }
          </div>

          @if (result()!.total > result()!.pageSize) {
            <div class="pagination">
              <button
                class="btn btn-ghost btn-sm"
                [disabled]="page() === 1"
                (click)="loadPage(page() - 1)"
              >
                ←
              </button>
              <span class="pagination-info"> {{ page() }} / {{ totalPages() }} </span>
              <button
                class="btn btn-ghost btn-sm"
                [disabled]="page() >= totalPages()"
                (click)="loadPage(page() + 1)"
              >
                →
              </button>
            </div>
          }
        }
      </div>
    }
  `,
})
export class PracticeHistoryComponent implements OnInit {
  private readonly svc = inject(PracticeService)

  protected readonly result = signal<PaginatedHistory | null>(null)
  protected readonly loading = signal(true)
  protected readonly page = signal(1)
  protected readonly selectedId = signal<string | null>(null)

  protected totalPages(): number {
    const r = this.result()
    if (!r) return 1
    return Math.max(1, Math.ceil(r.total / r.pageSize))
  }

  async ngOnInit(): Promise<void> {
    await this.loadPage(1)
  }

  async loadPage(p: number): Promise<void> {
    this.loading.set(true)
    this.page.set(p)
    try {
      this.result.set(await this.svc.getHistory(p, 20))
    } finally {
      this.loading.set(false)
    }
  }

  protected stateBadge(state: string): string {
    if (state === 'completed') return 'success'
    if (state === 'partially_completed') return 'warning'
    return 'neutral'
  }

  protected doneCount(item: PracticeHistoryItem): number {
    return item.plannedExercises.filter((pe) => pe.state === 'performed').length
  }

  protected formatDate(iso: string | null): string {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  protected formatSecs(secs: number): string {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }
}
