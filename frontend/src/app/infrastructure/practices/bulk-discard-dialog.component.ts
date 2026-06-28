import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core'
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { Button } from 'primeng/button'
import { Dialog } from 'primeng/dialog'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { catchError, debounceTime, from, of, switchMap } from 'rxjs'
import { PracticeService } from '../../application/practice.service'
import {
  DateRangeWeekdayFilterComponent,
  type DateRangeWeekdayFilter,
} from '../shared/date-range-weekday-filter.component'

@Component({
  selector: 'app-bulk-discard-dialog',
  standalone: true,
  imports: [TranslatePipe, Dialog, Button, Message, Skeleton, DateRangeWeekdayFilterComponent],
  styles: [
    `
      .discard-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .count-skeleton {
        width: 100%;
      }
    `,
  ],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onDialogVisibilityChange($event)"
      [header]="'calendar.bulk_discard.title' | translate"
      [modal]="true"
      [closable]="true"
      [draggable]="false"
      [style]="{ width: '480px', maxWidth: '95vw' }"
    >
      <div class="discard-content">
        <app-date-range-weekday-filter
          [visible]="visible()"
          (filterChange)="onFilterChange($event)"
        />

        @if (countLoading()) {
          <div class="count-skeleton">
            <p-skeleton height="40px" styleClass="w-full" />
          </div>
        } @else if (filter().from !== null && filter().to !== null) {
          @if (pendingCount() === 0) {
            <p-message severity="info" [text]="'calendar.bulk_discard.count_zero' | translate" />
          } @else if (pendingCount() !== null) {
            <p-message
              severity="warn"
              [text]="'calendar.bulk_discard.count' | translate: { count: pendingCount() }"
            />
          }
        }
      </div>

      <ng-template #footer>
        <p-button
          [text]="true"
          severity="secondary"
          [label]="'action.cancel' | translate"
          (onClick)="close()"
        />
        <p-button
          severity="danger"
          [label]="deleteLabel()"
          [disabled]="!canDiscard()"
          [loading]="deleting()"
          (onClick)="onDiscard()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class BulkDiscardDialogComponent {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly discarded = output<void>()

  private readonly practiceSvc = inject(PracticeService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  private readonly destroyRef = inject(DestroyRef)

  readonly filter = signal<DateRangeWeekdayFilter>({
    from: null,
    to: null,
    weekdays: new Set(),
    matchingDates: [],
  })
  readonly pendingCount = signal<number | null>(null)
  readonly countLoading = signal(false)
  readonly deleting = signal(false)

  readonly canDiscard = computed<boolean>(
    () =>
      this.filter().from !== null && this.filter().to !== null && (this.pendingCount() ?? 0) > 0,
  )

  readonly deleteLabel = computed<string>(() => {
    const count = this.pendingCount()
    if (!count) return this.t.instant('calendar.bulk_discard.discard_btn_empty')
    return this.t.instant('calendar.bulk_discard.discard_btn', { count })
  })

  constructor() {
    toObservable(this.filter)
      .pipe(
        debounceTime(300),
        switchMap(() => from(this.fetchCount()).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe()
  }

  onFilterChange(f: DateRangeWeekdayFilter): void {
    this.filter.set(f)
  }

  private async fetchCount(): Promise<void> {
    if (this.filter().from === null || this.filter().to === null) {
      this.pendingCount.set(null)
      return
    }
    this.countLoading.set(true)
    try {
      const from = this.filter().from!.toISOString().split('T')[0]
      const to = this.filter().to!.toISOString().split('T')[0]
      const weekdays = [...this.filter().weekdays]
      const { count } = await this.practiceSvc.countPendingByRange(from, to, weekdays)
      this.pendingCount.set(count)
    } catch {
      this.pendingCount.set(null)
    } finally {
      this.countLoading.set(false)
    }
  }

  async onDiscard(): Promise<void> {
    if (!this.canDiscard()) return
    this.deleting.set(true)
    try {
      const from = this.filter().from!.toISOString().split('T')[0]
      const to = this.filter().to!.toISOString().split('T')[0]
      const weekdays = [...this.filter().weekdays]
      await this.practiceSvc.discardPendingByRange(from, to, weekdays)
      this.discarded.emit()
      this.close()
    } catch (err) {
      console.error('[BulkDiscardDialog] onDiscard error:', err)
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('calendar.bulk_discard.error'),
      })
      this.deleting.set(false)
    }
  }

  close(): void {
    this.filter.set({ from: null, to: null, weekdays: new Set(), matchingDates: [] })
    this.pendingCount.set(null)
    this.deleting.set(false)
    this.visibleChange.emit(false)
  }

  onDialogVisibilityChange(value: boolean): void {
    if (!value) this.close()
    else this.visibleChange.emit(true)
  }
}
