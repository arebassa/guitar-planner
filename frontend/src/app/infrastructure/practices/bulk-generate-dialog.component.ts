import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { Button } from 'primeng/button'
import { DatePicker } from 'primeng/datepicker'
import { Dialog } from 'primeng/dialog'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { PracticeService } from '../../application/practice.service'
import type { PracticeTemplate } from '../../domain/template'
import { PracticeTemplatePickerComponent } from '../shared/practice-template-picker.component'
import { localDateStr } from '../shared/date-utils'
import { generationErrorKey } from './generation-error'

interface BulkSlot {
  templateId: string
  templateName: string
  label: string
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
  selector: 'app-bulk-generate-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Dialog,
    Button,
    DatePicker,
    InputText,
    Message,
    PracticeTemplatePickerComponent,
  ],
  styles: [
    `
      .dialog-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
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

      .slots-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .slots-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }

      .slot-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .template-picker-btn {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-family: inherit;
        font-size: var(--text-base);
        cursor: pointer;
        transition: border-color 0.15s;
      }

      .template-picker-btn:hover {
        border-color: var(--primary-color);
      }

      .template-picker-btn--empty .template-picker-btn__text {
        color: var(--text-color-secondary);
      }

      .template-picker-btn__text {
        flex: 1;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .template-picker-btn__icon {
        color: var(--text-color-secondary);
        font-size: 12px;
        flex-shrink: 0;
      }

      .slot-label-input {
        width: 110px;
        flex-shrink: 0;
      }

      @media (max-width: 479px) {
        .slot-row {
          flex-wrap: wrap;
        }

        .slot-label-input {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onDialogVisibilityChange($event)"
      [header]="'calendar.bulk_generate.title' | translate"
      [modal]="true"
      [closable]="true"
      [draggable]="false"
      [style]="{ width: '520px', maxWidth: '95vw' }"
    >
      <div style="display: flex; flex-direction: column; gap: 16px">
        <div class="dialog-field">
          <label>{{ 'calendar.bulk_generate.from' | translate }}</label>
          <p-datepicker
            [ngModel]="dateFrom()"
            (ngModelChange)="dateFrom.set($event)"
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
            (ngModelChange)="dateTo.set($event)"
            dateFormat="yy-mm-dd"
            [showIcon]="true"
            appendTo="body"
            style="width: 100%"
          />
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
              styleClass="weekday-warning"
              [text]="'calendar.bulk_generate.no_matching_days' | translate"
            />
          }
        </div>

        <div class="slots-section">
          <span class="slots-label">{{ 'calendar.bulk_generate.slots' | translate }}</span>

          @for (slot of slots(); track $index; let i = $index) {
            <div class="slot-row">
              <button
                type="button"
                class="template-picker-btn"
                [class.template-picker-btn--empty]="!slot.templateId"
                (click)="openPicker(i)"
              >
                <span class="template-picker-btn__text">
                  {{
                    slot.templateId
                      ? slot.templateName
                      : ('practice_template.picker.choose' | translate)
                  }}
                </span>
                <i class="pi pi-search template-picker-btn__icon"></i>
              </button>

              <input
                pInputText
                class="slot-label-input"
                [ngModel]="slot.label"
                (ngModelChange)="updateSlotLabel(i, $event)"
                [placeholder]="'calendar.schedule_dialog.label_placeholder' | translate"
              />

              @if (i < outputSlots().length) {
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-times"
                  [attr.aria-label]="'action.remove' | translate"
                  (onClick)="removeSlot(i)"
                />
              }
            </div>
          }
        </div>
      </div>

      <app-practice-template-picker
        [visible]="pickerVisible()"
        (visibleChange)="pickerVisible.set($event)"
        (selected)="onTemplateSelected($event)"
      />

      <ng-template #footer>
        <p-button
          [text]="true"
          severity="secondary"
          [label]="'action.cancel' | translate"
          (onClick)="close()"
        />
        <p-button
          [label]="'calendar.bulk_generate.generate' | translate"
          [disabled]="!canGenerate()"
          [loading]="saving()"
          (onClick)="onSave()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class BulkGenerateDialogComponent {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly generated = output<void>()

  private readonly practiceSvc = inject(PracticeService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly WEEKDAYS = WEEKDAYS

  readonly dateFrom = signal<Date | null>(null)
  readonly dateTo = signal<Date | null>(null)
  readonly selectedWeekdays = signal<Set<number>>(new Set())
  // Ghost row is always the last item; outputSlots() is the real rows
  readonly slots = signal<BulkSlot[]>([{ templateId: '', templateName: '', label: '' }])
  readonly pickerVisible = signal(false)
  readonly activeSlotIndex = signal<number | null>(null)
  readonly saving = signal(false)

  readonly outputSlots = computed<BulkSlot[]>(() => this.slots().slice(0, -1))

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

  readonly canGenerate = computed<boolean>(
    () =>
      this.dateFrom() !== null &&
      this.dateTo() !== null &&
      this.matchingDates().length > 0 &&
      this.outputSlots().some((s) => s.templateId !== ''),
  )

  toggleWeekday(iso: number): void {
    this.selectedWeekdays.update((s) => {
      const next = new Set(s)
      next.has(iso) ? next.delete(iso) : next.add(iso)
      return next
    })
  }

  openPicker(i: number): void {
    this.activeSlotIndex.set(i)
    this.pickerVisible.set(true)
  }

  onTemplateSelected(template: PracticeTemplate): void {
    const idx = this.activeSlotIndex()
    if (idx === null) return
    this.slots.update((list) => {
      const updated = list.map((s, i) =>
        i === idx ? { ...s, templateId: template.id, templateName: template.name } : s,
      )
      // Ghost row was filled → append a new ghost
      if (idx === list.length - 1) {
        updated.push({ templateId: '', templateName: '', label: '' })
      }
      return updated
    })
    this.activeSlotIndex.set(null)
  }

  updateSlotLabel(i: number, value: string): void {
    this.slots.update((list) => list.map((s, idx) => (idx === i ? { ...s, label: value } : s)))
  }

  removeSlot(i: number): void {
    if (i >= this.outputSlots().length) return
    this.slots.update((list) => list.filter((_, idx) => idx !== i))
  }

  async onSave(): Promise<void> {
    if (!this.canGenerate()) return
    this.saving.set(true)
    try {
      const validSlots = this.outputSlots().filter((s) => s.templateId !== '')
      const apiSlots = this.matchingDates().flatMap((date) =>
        validSlots.map((s) => ({ date, templateId: s.templateId, label: s.label || null })),
      )
      await this.practiceSvc.bulkGenerate(apiSlots)
      this.generated.emit()
      this.close()
    } catch (err) {
      console.error('[BulkGenerateDialog] onSave error:', err)
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant(generationErrorKey(err, 'calendar.bulk_generate.error')),
      })
      this.saving.set(false)
    }
  }

  close(): void {
    this.dateFrom.set(null)
    this.dateTo.set(null)
    this.selectedWeekdays.set(new Set())
    this.slots.set([{ templateId: '', templateName: '', label: '' }])
    this.activeSlotIndex.set(null)
    this.pickerVisible.set(false)
    this.saving.set(false)
    this.visibleChange.emit(false)
  }

  onDialogVisibilityChange(value: boolean): void {
    if (!value) this.close()
    else this.visibleChange.emit(true)
  }
}
