import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Select } from 'primeng/select'
import { InputNumber } from 'primeng/inputnumber'
import { Tag } from 'primeng/tag'
import { Dialog } from 'primeng/dialog'
import { InputText } from 'primeng/inputtext'
import { DatePicker } from 'primeng/datepicker'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'

interface CalendarDay {
  date: Date
  dateStr: string
  isCurrentMonth: boolean
  isToday: boolean
  practices: Practice[]
}

@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Select,
    InputNumber,
    Tag,
    Dialog,
    InputText,
    DatePicker,
    Toast,
  ],
  providers: [MessageService],
  styles: [
    `
      .calendar-page {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      .tabs {
        display: flex;
        border-bottom: 1px solid var(--surface-border);
        padding: 0 24px;
        gap: 0;
      }

      .tab-btn {
        padding: 12px 20px;
        background: none;
        border: none;
        border-bottom: 2px solid transparent;
        cursor: pointer;
        font-size: 14px;
        font-weight: 500;
        color: var(--text-color-secondary);
        font-family: inherit;
        transition:
          color 0.15s,
          border-color 0.15s;
      }

      .tab-btn.active {
        color: var(--primary-color);
        border-bottom-color: var(--primary-color);
      }

      .tab-content {
        flex: 1;
        padding: 24px;
        overflow-y: auto;
      }

      /* Calendar tab */
      .calendar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }

      .calendar-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--text-color);
        text-transform: capitalize;
      }

      .calendar-grid {
        width: 100%;
        border-collapse: collapse;
      }

      .calendar-grid th {
        padding: 8px;
        text-align: center;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text-color-secondary);
        border-bottom: 1px solid var(--surface-border);
      }

      .calendar-cell {
        vertical-align: top;
        border: 1px solid var(--surface-border);
        padding: 6px;
        min-height: 80px;
        width: calc(100% / 7);
      }

      .calendar-cell.other-month {
        background: var(--surface-ground);
        opacity: 0.5;
      }

      .calendar-cell.today .day-number {
        background: var(--primary-color);
        color: #fff;
        border-radius: 50%;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .day-number {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-color);
        margin-bottom: 4px;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .practice-chip {
        display: block;
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 3px;
        margin-bottom: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        cursor: default;
      }

      .practice-chip.pending {
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
      }

      .practice-chip.completed {
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        border: 1px solid var(--surface-border);
      }

      /* Sin fecha tab */
      .generate-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 20px;
      }

      .generate-row label {
        color: var(--text-color-secondary);
        font-size: 14px;
        font-weight: 500;
      }

      .practice-card {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        padding: 16px 20px;
        margin-bottom: 10px;
      }

      .card-header {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }

      .card-title {
        font-weight: 600;
        color: var(--text-color);
        font-size: 15px;
      }

      .card-meta {
        color: var(--text-color-secondary);
        font-size: 13px;
      }

      .chips-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
        list-style: none;
        padding: 0;
      }

      .chip-reason {
        color: var(--text-color-secondary);
        font-style: italic;
        font-size: 11px;
      }

      .card-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      /* Schedule dialog */
      .dialog-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 16px;
      }

      .dialog-field label {
        font-size: 13px;
        font-weight: 500;
        color: var(--text-color-secondary);
      }

      .label-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }

      .label-chip {
        height: 26px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 12px;
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          color 0.15s;
      }

      .label-chip:hover {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      @media (max-width: 767px) {
        .tab-content {
          padding: 16px;
        }
        .tabs {
          padding: 0 16px;
        }
        .calendar-cell {
          min-height: 48px;
          padding: 4px;
        }
        .card-meta {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="page-content" style="padding: 0">
      <div class="tabs">
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'calendar'"
          (click)="activeTab.set('calendar')"
        >
          {{ 'calendar.tab.calendar' | translate }}
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'unscheduled'"
          (click)="activeTab.set('unscheduled')"
        >
          {{ 'calendar.tab.unscheduled' | translate }}
          @if (unscheduledPractices().length > 0) {
            <span class="badge badge-neutral" style="margin-left:6px">{{
              unscheduledPractices().length
            }}</span>
          }
        </button>
      </div>

      <div class="tab-content">
        @if (activeTab() === 'calendar') {
          <div class="calendar-header">
            <p-button
              [text]="true"
              icon="pi pi-chevron-left"
              [ariaLabel]="'calendar.prev_month' | translate"
              (onClick)="prevMonth()"
            />
            <span class="calendar-title">{{ monthLabel() }}</span>
            <p-button
              [text]="true"
              icon="pi pi-chevron-right"
              [ariaLabel]="'calendar.next_month' | translate"
              (onClick)="nextMonth()"
            />
          </div>

          <table class="calendar-grid">
            <thead>
              <tr>
                @for (d of weekDays; track d) {
                  <th>{{ d }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (week of calendarWeeks(); track $index) {
                <tr>
                  @for (day of week; track day.dateStr) {
                    <td
                      class="calendar-cell"
                      [class.other-month]="!day.isCurrentMonth"
                      [class.today]="day.isToday"
                    >
                      <div class="day-number">{{ day.date.getDate() }}</div>
                      @for (p of day.practices; track p.id) {
                        <span
                          class="practice-chip"
                          [class.pending]="p.state === 'pending'"
                          [class.completed]="
                            p.state === 'completed' || p.state === 'partially_completed'
                          "
                          [title]="p.label ?? p.totalDurationMinutes + ' min'"
                        >
                          @if (p.state === 'completed' || p.state === 'partially_completed') {
                            ✓
                          }
                          {{ p.label ?? p.totalDurationMinutes + ' min' }}
                        </span>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        }

        @if (activeTab() === 'unscheduled') {
          <div>
            <div class="generate-row">
              <label>{{ 'practice.select_template' | translate }}</label>
              <p-select
                [(ngModel)]="selectedTemplateId"
                [options]="templateOptions()"
                optionValue="value"
                optionLabel="label"
                [placeholder]="'practice.choose' | translate"
                style="min-width:200px"
              />
              <p-inputnumber
                [(ngModel)]="generateCount"
                [min]="1"
                [max]="10"
                [inputStyle]="{ width: '64px', textAlign: 'center' }"
              />
              <p-button
                [label]="'practice.generate' | translate"
                [disabled]="!selectedTemplateId"
                (onClick)="generate()"
              />
            </div>

            @if (blockingPractice()) {
              <p
                style="padding: 10px 14px; background: var(--surface-ground); border-radius: var(--radius-sm); color: var(--text-color-secondary); font-size: 13px; margin-bottom: 16px;"
              >
                {{ 'practice.blocked_by_active' | translate }} #{{
                  blockingPractice()!.id.slice(0, 8)
                }}
              </p>
            }

            @if (unscheduledPractices().length === 0) {
              <div class="empty-state">
                <p>{{ 'calendar.unscheduled.empty' | translate }}</p>
              </div>
            }

            @for (p of unscheduledPractices(); track p.id) {
              <div class="practice-card">
                <div class="card-header">
                  <span class="card-title">
                    {{ 'practice.practice' | translate }} #{{ p.id.slice(0, 8) }}
                  </span>
                  <span class="card-meta"
                    >— {{ p.totalDurationMinutes }} {{ 'practice.minutes' | translate }}</span
                  >
                  <span class="card-meta"
                    >— {{ p.plannedExercises.length }} {{ 'practice.exercises' | translate }}</span
                  >
                  @if (p.isOutdated) {
                    <p-tag
                      [value]="'practice.outdated' | translate"
                      severity="warn"
                      icon="pi pi-exclamation-triangle"
                    />
                  }
                </div>

                <ul class="chips-list">
                  @for (pe of p.plannedExercises; track pe.id) {
                    <li>
                      <p-tag severity="secondary">
                        <span>
                          {{ pe.snapshotExerciseName }}
                          @if (pe.snapshotVariationName) {
                            <em> — {{ pe.snapshotVariationName }}</em>
                          }
                          <span class="chip-reason">
                            ({{ pe.snapshotDifficulty }}/5
                            @if (pe.snapshotBpm) {
                              , {{ pe.snapshotBpm }} BPM
                            }
                            — {{ pe.plannedDurationMinutes }} min)
                          </span>
                        </span>
                      </p-tag>
                    </li>
                  }
                </ul>

                <div class="card-actions">
                  @if (p.state === 'in_progress' || p.state === 'paused') {
                    <p-button
                      [label]="'practice.resume' | translate"
                      icon="pi pi-play"
                      (onClick)="navigate(p)"
                    />
                  } @else {
                    <p-button
                      [label]="'practice.start' | translate"
                      [disabled]="!!blockingPractice()"
                      (onClick)="start(p)"
                    />
                  }
                  <p-button
                    [label]="'calendar.schedule' | translate"
                    icon="pi pi-calendar"
                    severity="secondary"
                    [outlined]="true"
                    size="small"
                    (onClick)="openScheduleDialog(p)"
                  />
                  <p-button
                    [label]="'practice.regenerate' | translate"
                    icon="pi pi-refresh"
                    severity="secondary"
                    [outlined]="true"
                    size="small"
                    (onClick)="regenerate(p.id)"
                  />
                  <p-button
                    [label]="'practice.discard' | translate"
                    icon="pi pi-times"
                    severity="danger"
                    [outlined]="true"
                    size="small"
                    (onClick)="discard(p.id)"
                  />
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>

    <p-dialog
      [(visible)]="scheduleDialogVisible"
      [header]="'calendar.schedule_dialog.title' | translate"
      [modal]="true"
      [style]="{ width: '380px' }"
    >
      <div class="dialog-field">
        <label>{{ 'calendar.schedule_dialog.date' | translate }}</label>
        <p-datepicker
          [(ngModel)]="scheduleDate"
          dateFormat="yy-mm-dd"
          [showIcon]="true"
          [minDate]="today"
          style="width: 100%"
        />
      </div>
      <div class="dialog-field">
        <label>{{ 'calendar.schedule_dialog.label' | translate }}</label>
        <input
          pInputText
          [(ngModel)]="scheduleLabel"
          [placeholder]="'calendar.schedule_dialog.label_placeholder' | translate"
          style="width: 100%"
        />
        @if (existingLabels().length > 0) {
          <div class="label-chips">
            @for (lbl of existingLabels(); track lbl) {
              <button type="button" class="label-chip" (click)="scheduleLabel = lbl">
                {{ lbl }}
              </button>
            }
          </div>
        }
      </div>
      <ng-template #footer>
        <p-button
          [label]="'action.cancel' | translate"
          severity="secondary"
          [outlined]="true"
          (onClick)="scheduleDialogVisible = false"
        />
        <p-button
          [label]="'calendar.schedule_dialog.save' | translate"
          [disabled]="!scheduleDate"
          (onClick)="saveSchedule()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class CalendarPageComponent implements OnInit {
  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  protected readonly router = inject(Router)

  readonly activeTab = signal<'calendar' | 'unscheduled'>('calendar')

  readonly currentDate = signal(new Date())
  readonly today = new Date()

  readonly allCalendarPractices = signal<Map<string, Practice[]>>(new Map())
  readonly unscheduledPractices = signal<Practice[]>([])
  readonly existingLabels = signal<string[]>([])

  readonly blockingPractice = computed(
    () =>
      this.unscheduledPractices().find((p) => p.state === 'in_progress' || p.state === 'paused') ??
      null,
  )

  readonly weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

  readonly monthLabel = computed(() => {
    const d = this.currentDate()
    return d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  })

  readonly calendarWeeks = computed<CalendarDay[][]>(() => {
    const d = this.currentDate()
    const year = d.getFullYear()
    const month = d.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    // Monday-first: 0=Mon, 6=Sun
    let startDow = firstDay.getDay() - 1
    if (startDow < 0) startDow = 6

    const todayStr = this.today.toISOString().split('T')[0]
    const practicesMap = this.allCalendarPractices()

    const days: CalendarDay[] = []

    // Previous month padding
    for (let i = startDow - 1; i >= 0; i--) {
      const date = new Date(year, month, -i)
      const dateStr = date.toISOString().split('T')[0]
      days.push({
        date,
        dateStr,
        isCurrentMonth: false,
        isToday: false,
        practices: practicesMap.get(dateStr) ?? [],
      })
    }

    // Current month
    for (let d2 = 1; d2 <= lastDay.getDate(); d2++) {
      const date = new Date(year, month, d2)
      const dateStr = date.toISOString().split('T')[0]
      days.push({
        date,
        dateStr,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        practices: practicesMap.get(dateStr) ?? [],
      })
    }

    // Next month padding to fill last row
    const remaining = 7 - (days.length % 7)
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        const date = new Date(year, month + 1, i)
        const dateStr = date.toISOString().split('T')[0]
        days.push({
          date,
          dateStr,
          isCurrentMonth: false,
          isToday: false,
          practices: practicesMap.get(dateStr) ?? [],
        })
      }
    }

    const weeks: CalendarDay[][] = []
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7))
    }
    return weeks
  })

  generateCount = 1
  selectedTemplateId = ''
  readonly templates = signal<PracticeTemplate[]>([])
  readonly templateOptions = signal<{ value: string; label: string }[]>([])

  // Schedule dialog state
  scheduleDialogVisible = false
  scheduleDate: Date | null = null
  scheduleLabel = ''
  private schedulingPracticeId: string | null = null

  async ngOnInit(): Promise<void> {
    await Promise.all([
      this.loadCalendarMonth(),
      this.loadUnscheduled(),
      this.loadLabels(),
      this.loadTemplates(),
    ])
  }

  prevMonth(): void {
    const d = this.currentDate()
    this.currentDate.set(new Date(d.getFullYear(), d.getMonth() - 1, 1))
    void this.loadCalendarMonth()
  }

  nextMonth(): void {
    const d = this.currentDate()
    this.currentDate.set(new Date(d.getFullYear(), d.getMonth() + 1, 1))
    void this.loadCalendarMonth()
  }

  async generate(): Promise<void> {
    if (!this.selectedTemplateId) return
    await this.practiceSvc.generate(this.selectedTemplateId, this.generateCount)
    await this.loadUnscheduled()
  }

  async start(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    void this.router.navigate(['/practices', started.id, 'execute'])
  }

  navigate(practice: Practice): void {
    void this.router.navigate(['/practices', practice.id, 'execute'])
  }

  async regenerate(id: string): Promise<void> {
    await this.practiceSvc.regenerate(id)
    await this.loadUnscheduled()
  }

  async discard(id: string): Promise<void> {
    await this.practiceSvc.discard(id)
    await this.loadUnscheduled()
  }

  openScheduleDialog(practice: Practice): void {
    this.schedulingPracticeId = practice.id
    this.scheduleDate = null
    this.scheduleLabel = ''
    this.scheduleDialogVisible = true
  }

  async saveSchedule(): Promise<void> {
    if (!this.schedulingPracticeId || !this.scheduleDate) return
    try {
      const dateStr = this.scheduleDate.toISOString().split('T')[0]
      await this.practiceSvc.schedule(
        this.schedulingPracticeId,
        dateStr,
        this.scheduleLabel || null,
      )
      this.scheduleDialogVisible = false
      await Promise.all([this.loadCalendarMonth(), this.loadUnscheduled(), this.loadLabels()])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('calendar.schedule_error'),
      })
    }
  }

  private async loadCalendarMonth(): Promise<void> {
    const d = this.currentDate()
    const year = d.getFullYear()
    const month = d.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    const map = new Map<string, Practice[]>()

    // Load each day in the current month
    const datePromises: Promise<void>[] = []
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day)
      const dateStr = date.toISOString().split('T')[0]
      datePromises.push(
        this.practiceSvc.getByDate(dateStr).then((practices) => {
          if (practices.length > 0) map.set(dateStr, practices)
        }),
      )
    }
    await Promise.all(datePromises)
    this.allCalendarPractices.set(map)
  }

  private async loadUnscheduled(): Promise<void> {
    this.unscheduledPractices.set(await this.practiceSvc.getUnscheduled())
  }

  private async loadLabels(): Promise<void> {
    this.existingLabels.set(await this.practiceSvc.getLabels())
  }

  private async loadTemplates(): Promise<void> {
    this.templates.set(await this.templateSvc.getAll())
    this.templateOptions.set(this.templates().map((t) => ({ value: t.id, label: t.name })))
  }
}
