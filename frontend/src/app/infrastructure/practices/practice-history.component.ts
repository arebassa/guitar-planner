import { Component, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TableModule } from 'primeng/table'
import { Tag } from 'primeng/tag'
import { Paginator, type PaginatorState } from 'primeng/paginator'
import { PracticeService } from '../../application/practice.service'
import { PracticeHistoryDetailComponent } from './practice-history-detail.component'
import type { PracticeHistoryItem, PaginatedHistory } from '../../domain/practice'

@Component({
  selector: 'app-practice-history',
  standalone: true,
  imports: [TranslatePipe, TableModule, Tag, Paginator, PracticeHistoryDetailComponent],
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
        } @else if (!result()?.items?.length) {
          <div class="empty-state">
            <div style="font-size:36px">📋</div>
            <p>{{ 'history.empty' | translate }}</p>
          </div>
        } @else {
          <p-table [value]="result()!.items" [tableStyle]="{ 'min-width': '40rem' }" stripedRows>
            <ng-template #header>
              <tr>
                <th>{{ 'history.col.date' | translate }}</th>
                <th>{{ 'history.col.duration' | translate }}</th>
                <th>{{ 'history.col.exercises' | translate }}</th>
                <th style="width:7rem">{{ 'history.col.rating' | translate }}</th>
                <th style="width:9rem">{{ 'history.col.state' | translate }}</th>
              </tr>
            </ng-template>
            <ng-template #body let-item>
              <tr style="cursor:pointer" (click)="selectedId.set(item.id)">
                <td style="font-weight:600">{{ formatDate(item.completedAt) }}</td>
                <td>
                  {{ formatSecs(item.effectivePracticeDuration) }}
                  {{ 'history.effective' | translate }}
                </td>
                <td>
                  {{ doneCount(item) }}/{{ item.plannedExercises.length }}
                  {{ 'history.exercises_done' | translate }}
                </td>
                <td>{{ item.overallRating ? '★ ' + item.overallRating + '/5' : '—' }}</td>
                <td>
                  <p-tag
                    [value]="'practice.state.' + item.state | translate"
                    [severity]="stateSeverity(item.state)"
                  />
                </td>
              </tr>
            </ng-template>
          </p-table>

          @if (result()!.total > result()!.pageSize) {
            <p-paginator
              [rows]="result()!.pageSize"
              [totalRecords]="result()!.total"
              [first]="(page() - 1) * result()!.pageSize"
              (onPageChange)="onPageChange($event)"
            />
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

  onPageChange(event: PaginatorState): void {
    const newPage = Math.floor((event.first ?? 0) / (event.rows ?? 20)) + 1
    this.loadPage(newPage)
  }

  protected stateSeverity(state: string): 'success' | 'warn' | 'secondary' {
    if (state === 'completed') return 'success'
    if (state === 'partially_completed') return 'warn'
    return 'secondary'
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
