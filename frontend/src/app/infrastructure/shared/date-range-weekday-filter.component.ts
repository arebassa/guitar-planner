import { Component, computed, effect, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { DatePicker } from 'primeng/datepicker'
import { Message } from 'primeng/message'
import { localDateStr } from './date-utils'

export interface DateRangeWeekdayFilter {
  from: Date | null
  to: Date | null
  weekdays: Set<number>
  matchingDates: string[]
}

const WEEKDAYS = [
  { iso: 1, key: 'calendar.weekday.mon' },
  { iso: 2, key: 'calendar.weekday.tue' },
  { iso: 3, key: 'calendar.weekday.wed' },
  { iso: 4, key: 'calendar.weekday.thu' },
  { iso: 5, key: 'calendar.weekday.fri' },
  { iso: 6, key: 'calendar.weekday.sat' },
  { iso: 7, key: 'calendar.weekday.sun' },
] as const

@Component({
  selector: 'app-date-range-weekday-filter',
  standalone: true,
  imports: [FormsModule, TranslatePipe, DatePicker, Message],
  styles: [
    `
      .date-range-weekday-filter {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .date-range-row {
        display: flex;
        gap: 12px;
      }

      .dialog-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1;
      }

      .dialog-field label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }

      .weekday-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .weekday-filter {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }

      .weekday-chip {
        min-width: 36px;
        padding: 4px 10px;
        border-radius: 16px;
        border: 1px solid var(--surface-border);
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .weekday-chip:hover:not(.weekday-chip--active) {
        border-color: var(--primary-color);
        color: var(--text-color);
      }

      .weekday-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
        font-weight: 600;
      }

      @media (max-width: 479px) {
        .date-range-row {
          flex-direction: column;
        }
      }
    `,
  ],
  template: `
    <div class="date-range-weekday-filter">
      <div class="date-range-row">
        <div class="dialog-field">
          <label>{{ 'calendar.bulk_generate.from' | translate }}</label>
          <p-datepicker
            [ngModel]="dateFrom()"
            (ngModelChange)="onFromChange($event)"
            dateFormat="yy-mm-dd"
            [showIcon]="true"
            appendTo="body"
            style="width: 100%"
          />
        </div>
        <div class="dialog-field">
          <label>{{ 'calendar.bulk_generate.to' | translate }}</label>
          <p-datepicker
            [ngModel]="dateTo()"
            (ngModelChange)="onToChange($event)"
            dateFormat="yy-mm-dd"
            [showIcon]="true"
            appendTo="body"
            style="width: 100%"
          />
        </div>
      </div>

      <div class="weekday-section">
        <div class="weekday-filter">
          @for (day of WEEKDAYS; track day.iso) {
            <button
              type="button"
              class="weekday-chip"
              [class.weekday-chip--active]="selectedWeekdays().has(day.iso)"
              (click)="toggleWeekday(day.iso)"
            >
              {{ day.key | translate }}
            </button>
          }
        </div>

        @if (weekdaysNoMatch()) {
          <p-message
            severity="warn"
            [text]="'calendar.bulk_generate.no_matching_days' | translate"
          />
        }
      </div>
    </div>
  `,
})
export class DateRangeWeekdayFilterComponent {
  readonly visible = input<boolean>(false)
  readonly filterChange = output<DateRangeWeekdayFilter>()

  readonly WEEKDAYS = WEEKDAYS

  readonly dateFrom = signal<Date | null>(null)
  readonly dateTo = signal<Date | null>(null)
  readonly selectedWeekdays = signal<Set<number>>(new Set())

  readonly matchingDates = computed<string[]>(() => {
    const from = this.dateFrom()
    const to = this.dateTo()
    if (!from || !to) return []
    const result: string[] = []
    const cur = new Date(from)
    cur.setHours(0, 0, 0, 0)
    const end = new Date(to)
    end.setHours(23, 59, 59, 999)
    while (cur <= end) {
      const isoDay = cur.getDay() === 0 ? 7 : cur.getDay()
      if (this.selectedWeekdays().size === 0 || this.selectedWeekdays().has(isoDay)) {
        result.push(localDateStr(cur))
      }
      cur.setDate(cur.getDate() + 1)
    }
    return result
  })

  readonly weekdaysNoMatch = computed<boolean>(
    () =>
      this.selectedWeekdays().size > 0 &&
      this.dateFrom() !== null &&
      this.dateTo() !== null &&
      this.matchingDates().length === 0,
  )

  constructor() {
    effect(() => {
      if (!this.visible()) this.reset()
    })
  }

  onFromChange(date: Date | null): void {
    this.dateFrom.set(date)
    this.emitFilter()
  }

  onToChange(date: Date | null): void {
    this.dateTo.set(date)
    this.emitFilter()
  }

  toggleWeekday(iso: number): void {
    this.selectedWeekdays.update((s) => {
      const next = new Set(s)
      next.has(iso) ? next.delete(iso) : next.add(iso)
      return next
    })
    this.emitFilter()
  }

  private emitFilter(): void {
    this.filterChange.emit({
      from: this.dateFrom(),
      to: this.dateTo(),
      weekdays: this.selectedWeekdays(),
      matchingDates: this.matchingDates(),
    })
  }

  private reset(): void {
    this.dateFrom.set(null)
    this.dateTo.set(null)
    this.selectedWeekdays.set(new Set())
  }
}
