import { Component, OnInit, ViewChild, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'

import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Select } from 'primeng/select'
import { InputNumber } from 'primeng/inputnumber'
import { Tag } from 'primeng/tag'
import { Dialog } from 'primeng/dialog'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { InputText } from 'primeng/inputtext'
import { DatePicker } from 'primeng/datepicker'
import { Toast } from 'primeng/toast'
import { Popover } from 'primeng/popover'
import { Tooltip } from 'primeng/tooltip'
import { ConfirmationService, MessageService } from 'primeng/api'
import { PracticeService } from '../../application/practice.service'
import { TemplateService } from '../../application/template.service'
import type { Practice } from '../../domain/practice'
import type { PracticeTemplate } from '../../domain/template'
import { BulkGenerateDialogComponent } from './bulk-generate-dialog.component'
import { BulkDiscardDialogComponent } from './bulk-discard-dialog.component'
import { SingleDateGenerateDialogComponent } from './single-date-generate-dialog.component'
import { localDateStr } from '../shared/date-utils'
import { generationErrorKey } from './generation-error'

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
    ConfirmDialog,
    InputText,
    DatePicker,
    Toast,
    Popover,
    Tooltip,
    BulkGenerateDialogComponent,
    BulkDiscardDialogComponent,
    SingleDateGenerateDialogComponent,
  ],
  providers: [MessageService, ConfirmationService],
  styles: [
    `
      /* Full-width, unlike the global .page-content (max-width: 1200px) —
       * matches exercises-page's own pattern (via app-index-shell, which
       * has no width cap either) so the calendar grid gets the full page
       * width instead of being centered in a narrower column. */
      .calendar-page-content {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 24px;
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

      .calendar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
        gap: 12px;
      }

      .calendar-header-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .calendar-header-center {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .calendar-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--text-color);
        text-transform: capitalize;
        min-width: 220px;
        text-align: center;
      }

      .view-toggle {
        display: flex;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        overflow: hidden;
      }

      .view-toggle-btn {
        padding: 6px 12px;
        background: none;
        border: none;
        font-size: 12px;
        font-weight: 500;
        color: var(--text-color-secondary);
        cursor: pointer;
        font-family: inherit;
        transition:
          background 0.15s,
          color 0.15s;
      }

      .view-toggle-btn.active {
        background: var(--primary-color);
        color: #fff;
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
        cursor: pointer;
        transition: background 0.1s;
      }

      .calendar-cell:hover {
        background: var(--surface-hover);
      }

      .calendar-cell.other-month {
        background: var(--surface-ground);
        opacity: 0.5;
      }

      .calendar-cell.today .day-number {
        background: var(--primary-color);
        color: #fff;
        border-radius: 50%;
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
        cursor: pointer;
        transition: opacity 0.1s;
      }

      .practice-chip:hover {
        opacity: 0.8;
      }

      .practice-chip.pending {
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
      }

      .chip-metric {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin-left: 4px;
      }

      .chip-metric .pi {
        font-size: 9px;
      }

      .practice-chip.completed {
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        border: 1px solid var(--surface-border);
      }

      /* Week view — expanded chip detail (ADR-0074/#follow-up), unused in month view */
      .calendar-cell--week {
        min-height: 280px;
      }

      .practice-chip--week {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 8px 10px;
        font-size: 12px;
        white-space: normal;
      }

      .chip-template {
        color: var(--text-color-secondary);
        font-size: 11px;
      }

      .chip-metrics-row {
        display: flex;
        gap: 8px;
      }

      .chip-toggle-all {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        background: none;
        border: none;
        padding: 0;
        color: var(--primary-color);
        cursor: pointer;
        border-radius: 3px;
        flex-shrink: 0;
      }

      .chip-toggle-all .pi {
        font-size: 9px;
      }

      .chip-toggle-all:hover {
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
      }

      .chip-categories {
        list-style: none;
        padding: 0;
        margin: 2px 0 0;
        display: flex;
        flex-direction: column;
        gap: 1px;
      }

      .chip-category-toggle {
        display: flex;
        align-items: center;
        gap: 4px;
        width: 100%;
        background: none;
        border: none;
        padding: 0;
        margin: 0;
        color: var(--text-color-secondary);
        font-size: 10px;
        font-family: inherit;
        cursor: pointer;
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .chip-category-toggle:hover {
        color: var(--text-color);
      }

      .chip-category-toggle .pi {
        font-size: 8px;
        flex-shrink: 0;
      }

      .chip-exercise-list {
        list-style: none;
        padding: 0;
        margin: 1px 0 2px 14px;
        display: flex;
        flex-direction: column;
        gap: 1px;
      }

      .chip-exercise-list li {
        font-size: 10px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .chip-exercise-list li::before {
        content: '•';
        margin-right: 4px;
        color: var(--text-color-secondary);
      }

      .chip-rating {
        text-align: right;
        font-size: 11px;
        color: var(--text-color-secondary);
        margin-top: auto;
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

      /* Dialogs / labels */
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

      /* Bulk generate slot row */
      .slot-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }

      /* Side panel */
      .side-panel {
        min-width: 180px;
        max-width: 220px;
      }

      .panel-label {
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

      .panel-title {
        font-size: 13px;
        font-weight: 700;
        color: var(--text-color);
        margin-bottom: 4px;
        line-height: 1.3;
      }

      .panel-meta {
        font-size: 11px;
        color: var(--text-color-secondary);
        margin-bottom: 10px;
      }

      .panel-click-hint {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 10px;
        color: var(--text-color-secondary);
        opacity: 0.6;
        margin-top: 4px;
      }

      .panel-divider {
        border: none;
        border-top: 1px solid var(--surface-border);
        margin: 8px 0 4px;
      }

      .panel-actions {
        display: flex;
        align-items: center;
        gap: 2px;
      }

      @media (max-width: 767px) {
        .tab-content {
          padding: 16px;
        }
        .tabs {
          padding: 0 16px;
        }
        .calendar-header {
          flex-wrap: wrap;
          justify-content: center;
        }
        .calendar-header-actions {
          justify-content: center;
        }
        .calendar-title {
          min-width: 170px;
        }
        /* Only the grid scrolls sideways; the controls stay in view. */
        .calendar-grid-wrapper {
          overflow-x: auto;
        }
        .calendar-cell {
          min-height: 48px;
          padding: 4px;
        }
        .calendar-cell--week {
          min-height: 280px;
          min-width: 140px;
        }
        .calendar-grid-wrapper--week {
          overflow-x: auto;
        }
        .calendar-grid-wrapper--week table.calendar-grid {
          min-width: 980px;
        }
        .card-meta {
          display: none;
        }
        .calendar-title {
          min-width: 0;
          font-size: 15px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="calendar-page-content">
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
        <!-- ─── Calendario tab ─── -->
        @if (activeTab() === 'calendar') {
          <div class="calendar-header">
            <div style="display:flex;align-items:center;gap:4px">
              <p-button [text]="true" icon="pi pi-chevron-left" (onClick)="prev()" />
              <div class="calendar-header-center">
                <span class="calendar-title">{{ periodLabel() }}</span>
              </div>
              <p-button [text]="true" icon="pi pi-chevron-right" (onClick)="next()" />
            </div>

            <div class="calendar-header-actions">
              <div class="view-toggle">
                <button
                  class="view-toggle-btn"
                  [class.active]="viewMode() === 'month'"
                  (click)="setView('month')"
                >
                  {{ 'calendar.view.month' | translate }}
                </button>
                <button
                  class="view-toggle-btn"
                  [class.active]="viewMode() === 'week'"
                  (click)="setView('week')"
                >
                  {{ 'calendar.view.week' | translate }}
                </button>
              </div>
              <p-button
                icon="pi pi-plus"
                [label]="'calendar.bulk_generate.btn' | translate"
                size="small"
                (onClick)="openBulkDialog()"
              />
              <p-button
                [text]="true"
                severity="danger"
                icon="pi pi-trash"
                [label]="'calendar.bulk_discard.btn' | translate"
                size="small"
                (onClick)="discardDialogVisible = true"
              />
            </div>
          </div>

          <div
            class="calendar-grid-wrapper"
            [class.calendar-grid-wrapper--week]="viewMode() === 'week'"
          >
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
                        [class.calendar-cell--week]="viewMode() === 'week'"
                        (click)="onDayCellClick(day, $event)"
                      >
                        <div class="day-number">{{ day.date.getDate() }}</div>
                        @for (p of day.practices; track p.id) {
                          <span
                            class="practice-chip"
                            [class.pending]="p.state === 'pending'"
                            [class.completed]="
                              p.state === 'completed' || p.state === 'partially_completed'
                            "
                            [class.practice-chip--week]="viewMode() === 'week'"
                            (mouseenter)="onChipHover(p, $event)"
                            (mouseleave)="onChipLeave()"
                            (click)="onPracticeChipClick(p, $event)"
                          >
                            @if (p.state === 'completed' || p.state === 'partially_completed') {
                              ✓
                            }
                            @if (chipLabelText(p); as labelText) {
                              <span class="chip-label">{{ labelText }}</span>
                            }
                            @if (viewMode() === 'week' && chipTemplateText(p); as templateText) {
                              <span class="chip-template">{{ templateText }}</span>
                            }
                            <span class="chip-metrics-row">
                              @if (chipShowDuration(p)) {
                                <span class="chip-metric"
                                  ><i class="pi pi-clock"></i>{{ p.totalDurationMinutes }}'</span
                                >
                              }
                              @if (chipShowCount(p)) {
                                <span class="chip-metric"
                                  ><i class="pi pi-list"></i>{{ p.plannedExercises.length }}</span
                                >
                              }
                              @if (viewMode() === 'week' && chipCategoryGroups(p).length > 1) {
                                <button
                                  type="button"
                                  class="chip-toggle-all"
                                  [attr.aria-label]="
                                    (chipAllCategoriesExpanded(p)
                                      ? 'calendar.chip.collapse_all'
                                      : 'calendar.chip.expand_all'
                                    ) | translate
                                  "
                                  [pTooltip]="
                                    (chipAllCategoriesExpanded(p)
                                      ? 'calendar.chip.collapse_all'
                                      : 'calendar.chip.expand_all'
                                    ) | translate
                                  "
                                  tooltipPosition="top"
                                  (click)="toggleAllChipCategories(p, $event)"
                                >
                                  <i
                                    class="pi"
                                    [class.pi-angle-double-down]="!chipAllCategoriesExpanded(p)"
                                    [class.pi-angle-double-up]="chipAllCategoriesExpanded(p)"
                                  ></i>
                                </button>
                              }
                            </span>
                            @if (viewMode() === 'week' && p.plannedExercises.length > 0) {
                              <ul class="chip-categories">
                                @for (group of chipCategoryGroups(p); track group.name) {
                                  <li>
                                    <button
                                      type="button"
                                      class="chip-category-toggle"
                                      (click)="toggleChipCategory(p.id, group.name, $event)"
                                    >
                                      <i
                                        class="pi"
                                        [class.pi-chevron-right]="
                                          !isChipCategoryExpanded(p.id, group.name)
                                        "
                                        [class.pi-chevron-down]="
                                          isChipCategoryExpanded(p.id, group.name)
                                        "
                                      ></i>
                                      {{ group.count }} {{ group.name }}
                                    </button>
                                    @if (isChipCategoryExpanded(p.id, group.name)) {
                                      <ul class="chip-exercise-list">
                                        @for (name of group.exercises; track $index) {
                                          <li>{{ name }}</li>
                                        }
                                      </ul>
                                    }
                                  </li>
                                }
                              </ul>
                            }
                            @if (viewMode() === 'week' && chipRatingText(p); as ratingText) {
                              <span class="chip-rating">{{ ratingText }}</span>
                            }
                          </span>
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- ─── Sin fecha tab ─── -->
        @if (activeTab() === 'unscheduled') {
          <div>
            <div class="generate-row">
              <label>{{ 'practice.select_template' | translate }}</label>
              <p-select
                data-testid="unscheduled-template"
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
                (onClick)="generateUnscheduled()"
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
                            — {{ formatSecs(pe.plannedDurationSeconds) }})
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
                    (onClick)="regenerateUnscheduled(p.id)"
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

    <!-- ─── Schedule dialog (assign date to an unscheduled practice) ─── -->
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
          appendTo="body"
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

    <!-- ─── Bulk generate dialog ─── -->
    <app-bulk-generate-dialog [(visible)]="bulkDialogVisible" (generated)="onBulkGenerated()" />

    <!-- ─── Bulk discard dialog ─── -->
    <app-bulk-discard-dialog [(visible)]="discardDialogVisible" (discarded)="onBulkDiscarded()" />

    <!-- ─── Single-date generate dialog ─── -->
    <app-single-date-generate-dialog
      [(visible)]="singleDateDialogVisible"
      [date]="singleDateTarget()"
      (generated)="onBulkGenerated()"
    />

    <!-- ─── Per-session side panel ─── -->
    <p-popover #sessionPanel (onHide)="onPanelHide()">
      @if (selectedPractice()) {
        <div class="side-panel" (mouseenter)="cancelHide()" (mouseleave)="onPanelLeave()">
          @if (selectedPractice()!.label) {
            <div class="panel-label">{{ selectedPractice()!.label }}</div>
          }
          <div class="panel-title">{{ templateNameById(selectedPractice()!.templateId) }}</div>
          <div class="panel-meta">
            {{ selectedPractice()!.totalDurationMinutes }}
            {{ 'practice.minutes' | translate }} ·
            {{ selectedPractice()!.plannedExercises.length }}
            {{ 'practice.exercises' | translate }}
          </div>

          @if (panelMode() === 'info') {
            <div class="panel-click-hint">
              <i class="pi pi-mouse"></i>
              {{ 'calendar.panel.click_hint' | translate }}
            </div>
          }

          @if (panelMode() === 'actions') {
            <hr class="panel-divider" />
            <div class="panel-actions">
              @if (
                selectedPractice()!.state === 'pending' ||
                selectedPractice()!.state === 'in_progress' ||
                selectedPractice()!.state === 'paused'
              ) {
                <p-button
                  [text]="true"
                  icon="pi pi-play"
                  [pTooltip]="
                    selectedPractice()!.state === 'pending'
                      ? ('practice.start' | translate)
                      : ('practice.resume' | translate)
                  "
                  tooltipPosition="bottom"
                  (onClick)="panelStartAndClose()"
                />
              }
              @if (
                selectedPractice()!.state !== 'completed' &&
                selectedPractice()!.state !== 'partially_completed'
              ) {
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-calendar"
                  [pTooltip]="'calendar.panel.reschedule' | translate"
                  tooltipPosition="bottom"
                  (onClick)="panelReschedule()"
                />
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-refresh"
                  [pTooltip]="'calendar.panel.regenerate' | translate"
                  tooltipPosition="bottom"
                  (onClick)="panelRegenerate()"
                />
              }
              <p-button
                [text]="true"
                severity="danger"
                icon="pi pi-trash"
                [pTooltip]="'practice.discard' | translate"
                tooltipPosition="bottom"
                (onClick)="panelDelete()"
              />
            </div>
          }
        </div>
      }
    </p-popover>

    <!-- ─── Reschedule dialog (from side panel) ─── -->
    <p-dialog
      [(visible)]="rescheduleDialogVisible"
      [header]="'calendar.panel.reschedule' | translate"
      [modal]="true"
      [style]="{ width: '380px' }"
    >
      <div class="dialog-field">
        <label>{{ 'calendar.schedule_dialog.date' | translate }}</label>
        <p-datepicker
          [(ngModel)]="rescheduleDate"
          dateFormat="yy-mm-dd"
          [showIcon]="true"
          appendTo="body"
          style="width: 100%"
        />
      </div>
      <div class="dialog-field">
        <label>{{ 'calendar.schedule_dialog.label' | translate }}</label>
        <input
          pInputText
          [(ngModel)]="rescheduleLabel"
          [placeholder]="'calendar.schedule_dialog.label_placeholder' | translate"
          style="width: 100%"
        />
        @if (existingLabels().length > 0) {
          <div class="label-chips">
            @for (lbl of existingLabels(); track lbl) {
              <button type="button" class="label-chip" (click)="rescheduleLabel = lbl">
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
          (onClick)="rescheduleDialogVisible = false"
        />
        <p-button
          [label]="'action.save' | translate"
          [disabled]="!rescheduleDate"
          (onClick)="saveReschedule()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class CalendarPageComponent implements OnInit {
  @ViewChild('sessionPanel') sessionPanelRef!: Popover

  private readonly practiceSvc = inject(PracticeService)
  private readonly templateSvc = inject(TemplateService)
  private readonly messageService = inject(MessageService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly t = inject(TranslateService)
  protected readonly router = inject(Router)

  readonly activeTab = signal<'calendar' | 'unscheduled'>('calendar')
  readonly viewMode = signal<'month' | 'week'>('month')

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

  readonly templates = signal<PracticeTemplate[]>([])
  readonly templateOptions = signal<{ value: string; label: string }[]>([])
  private readonly templateMap = signal<Map<string, string>>(new Map())

  readonly periodLabel = computed(() => {
    const d = this.currentDate()
    if (this.viewMode() === 'month') {
      return d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
    }
    const weekStart = this.weekStart(d)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
    return `${weekStart.toLocaleDateString('es-ES', opts)} – ${weekEnd.toLocaleDateString('es-ES', { ...opts, year: 'numeric' })}`
  })

  readonly calendarWeeks = computed<CalendarDay[][]>(() => {
    const d = this.currentDate()
    const practicesMap = this.allCalendarPractices()
    const todayStr = localDateStr(this.today)

    if (this.viewMode() === 'week') {
      const ws = this.weekStart(d)
      const days: CalendarDay[] = []
      for (let i = 0; i < 7; i++) {
        const date = new Date(ws)
        date.setDate(ws.getDate() + i)
        const dateStr = localDateStr(date)
        days.push({
          date,
          dateStr,
          isCurrentMonth: true,
          isToday: dateStr === todayStr,
          practices: practicesMap.get(dateStr) ?? [],
        })
      }
      return [days]
    }

    // Monthly
    const year = d.getFullYear()
    const month = d.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    let startDow = firstDay.getDay() - 1
    if (startDow < 0) startDow = 6

    const days: CalendarDay[] = []

    for (let i = startDow - 1; i >= 0; i--) {
      const date = new Date(year, month, -i)
      const dateStr = localDateStr(date)
      days.push({
        date,
        dateStr,
        isCurrentMonth: false,
        isToday: false,
        practices: practicesMap.get(dateStr) ?? [],
      })
    }

    for (let d2 = 1; d2 <= lastDay.getDate(); d2++) {
      const date = new Date(year, month, d2)
      const dateStr = localDateStr(date)
      days.push({
        date,
        dateStr,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        practices: practicesMap.get(dateStr) ?? [],
      })
    }

    const remaining = 7 - (days.length % 7)
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        const date = new Date(year, month + 1, i)
        const dateStr = localDateStr(date)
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
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
    return weeks
  })

  protected formatSecs(secs: number): string {
    const minutes = Math.floor(secs / 60)
    const seconds = secs % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
  }

  // Calendar chip: adaptive info by label length (issue #337). Priority to
  // keep is label > duration > exercise count — the exercise count is the
  // first thing dropped when the label leaves little room, and a very long
  // label is truncated with an ellipsis rather than pushed off entirely.
  private static readonly CHIP_LABEL_SHORT_MAX = 8
  private static readonly CHIP_LABEL_MEDIUM_MAX = 14

  protected chipLabelText(p: Practice): string | null {
    if (!p.label) return null
    if (p.label.length > CalendarPageComponent.CHIP_LABEL_MEDIUM_MAX) {
      return p.label.slice(0, CalendarPageComponent.CHIP_LABEL_MEDIUM_MAX) + '…'
    }
    return p.label
  }

  protected chipShowDuration(p: Practice): boolean {
    if (this.viewMode() === 'week') return true
    return !p.label || p.label.length <= CalendarPageComponent.CHIP_LABEL_MEDIUM_MAX
  }

  protected chipShowCount(p: Practice): boolean {
    if (this.viewMode() === 'week') return true
    return !p.label || p.label.length <= CalendarPageComponent.CHIP_LABEL_SHORT_MAX
  }

  // Week view only (ADR-0074): unlike month view, week view has enough room
  // to always show these regardless of label length, so no adaptive
  // truncation applies to them.
  protected chipTemplateText(p: Practice): string | null {
    return p.snapshotTemplateName || null
  }

  protected chipRatingText(p: Practice): string | null {
    const isCompleted = p.state === 'completed' || p.state === 'partially_completed'
    if (!isCompleted || !p.overallRating) return null
    return `★ ${p.overallRating}/5`
  }

  /** Exercises grouped by each one's own snapshotCategoryName (falls back to
   *  a generic bucket when unset), descending by count. Collapsed by
   *  default — expanding a category (see `expandedChipCategories` below)
   *  reveals every exercise in it, with no cap. */
  protected chipCategoryGroups(
    p: Practice,
  ): { name: string; count: number; exercises: string[] }[] {
    const groups = new Map<string, string[]>()
    for (const pe of p.plannedExercises) {
      const name = pe.snapshotCategoryName ?? this.t.instant('calendar.chip.uncategorized')
      const list = groups.get(name)
      if (list) list.push(pe.snapshotExerciseName)
      else groups.set(name, [pe.snapshotExerciseName])
    }
    return [...groups.entries()]
      .map(([name, exercises]) => ({ name, count: exercises.length, exercises }))
      .sort((a, b) => b.count - a.count)
  }

  // Which (practiceId, categoryName) pairs are expanded — keyed as a single
  // string since the same category name can repeat across different chips.
  readonly expandedChipCategories = signal<Set<string>>(new Set())

  protected isChipCategoryExpanded(practiceId: string, categoryName: string): boolean {
    return this.expandedChipCategories().has(`${practiceId}:${categoryName}`)
  }

  protected toggleChipCategory(practiceId: string, categoryName: string, event: MouseEvent): void {
    event.stopPropagation() // don't also trigger the chip's own click (side panel)
    const key = `${practiceId}:${categoryName}`
    this.expandedChipCategories.update((set) => {
      const next = new Set(set)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  /** True only when every category of this practice is currently expanded —
   *  drives the "Desplegar todo"/"Colapsar todo" toggle's own label/state. */
  protected chipAllCategoriesExpanded(p: Practice): boolean {
    const groups = this.chipCategoryGroups(p)
    return groups.length > 0 && groups.every((g) => this.isChipCategoryExpanded(p.id, g.name))
  }

  protected toggleAllChipCategories(p: Practice, event: MouseEvent): void {
    event.stopPropagation()
    const groups = this.chipCategoryGroups(p)
    const collapse = this.chipAllCategoriesExpanded(p)
    this.expandedChipCategories.update((set) => {
      const next = new Set(set)
      for (const g of groups) {
        const key = `${p.id}:${g.name}`
        if (collapse) next.delete(key)
        else next.add(key)
      }
      return next
    })
  }

  // Unscheduled stack controls
  generateCount = 1
  selectedTemplateId = ''

  // Assign-date dialog
  scheduleDialogVisible = false
  scheduleDate: Date | null = null
  scheduleLabel = ''
  private schedulingPracticeId: string | null = null

  // Bulk generate dialog
  bulkDialogVisible = false

  // Bulk discard dialog
  discardDialogVisible = false

  // Single-date generate dialog
  readonly singleDateTarget = signal<string | null>(null)
  singleDateDialogVisible = false

  // Side panel
  readonly selectedPractice = signal<Practice | null>(null)
  readonly panelMode = signal<'info' | 'actions'>('info')
  private hideTimer: ReturnType<typeof setTimeout> | null = null

  // Reschedule dialog (from panel)
  rescheduleDialogVisible = false
  rescheduleDate: Date | null = null
  rescheduleLabel = ''
  private reschedulingPracticeId: string | null = null

  async ngOnInit(): Promise<void> {
    await Promise.all([
      this.loadCalendarPeriod(),
      this.loadUnscheduled(),
      this.loadLabels(),
      this.loadTemplates(),
    ])
  }

  setView(mode: 'month' | 'week'): void {
    this.viewMode.set(mode)
    void this.loadCalendarPeriod()
  }

  prev(): void {
    const d = this.currentDate()
    if (this.viewMode() === 'month') {
      this.currentDate.set(new Date(d.getFullYear(), d.getMonth() - 1, 1))
    } else {
      const prev = new Date(d)
      prev.setDate(d.getDate() - 7)
      this.currentDate.set(prev)
    }
    void this.loadCalendarPeriod()
  }

  next(): void {
    const d = this.currentDate()
    if (this.viewMode() === 'month') {
      this.currentDate.set(new Date(d.getFullYear(), d.getMonth() + 1, 1))
    } else {
      const next = new Date(d)
      next.setDate(d.getDate() + 7)
      this.currentDate.set(next)
    }
    void this.loadCalendarPeriod()
  }

  onDayCellClick(day: CalendarDay, event: MouseEvent): void {
    const target = event.target as HTMLElement
    if (target.classList.contains('practice-chip')) return
    if (day.practices.length === 0) {
      this.singleDateTarget.set(day.dateStr)
      this.singleDateDialogVisible = true
    }
  }

  onChipHover(practice: Practice, event: MouseEvent): void {
    // While a panel is anchored (actions mode, opened by a click), ignore
    // hover on other chips entirely — otherwise the mouse passing over a
    // stacked chip on its way to the panel's buttons hijacks the panel.
    if (this.panelMode() === 'actions') return
    this.clearHideTimer()
    this.selectedPractice.set(practice)
    this.panelMode.set('info')
    this.showPanel(event)
  }

  onChipLeave(): void {
    if (this.panelMode() === 'info') {
      this.hideTimer = setTimeout(() => this.sessionPanelRef.hide(), 180)
    }
  }

  onPracticeChipClick(practice: Practice, event: MouseEvent): void {
    event.stopPropagation()
    this.clearHideTimer()
    if (this.selectedPractice() === practice && this.panelMode() === 'actions') {
      this.closePanel()
      return
    }
    this.selectedPractice.set(practice)
    this.panelMode.set('actions')
    this.showPanel(event)
  }

  /**
   * `Popover.show()` only repositions the container (`align()`) as part of
   * its own enter-animation lifecycle — if the popover is already open and
   * we just retarget it to a different chip (or reopen it right after a
   * click-close, before the shared instance has fully torn down), it can
   * stay visually anchored to the *previous* chip's coordinates even though
   * its content already reflects the new one. Calling `align()` right after
   * `show()` forces it to reposition against the current `target`
   * immediately; it's a safe no-op if the container isn't rendered yet.
   */
  private showPanel(event: MouseEvent): void {
    this.sessionPanelRef.show(event)
    this.sessionPanelRef.align()
  }

  cancelHide(): void {
    this.clearHideTimer()
  }

  onPanelLeave(): void {
    if (this.panelMode() === 'info') {
      this.hideTimer = setTimeout(() => this.sessionPanelRef.hide(), 180)
    }
  }

  onPanelHide(): void {
    this.clearHideTimer()
    this.panelMode.set('info')
    this.selectedPractice.set(null)
  }

  /**
   * Closes a panel WE are dismissing (as opposed to the user clicking
   * outside / Escape, which PrimeNG handles itself and reports via
   * `(onHide)` → `onPanelHide()`). PrimeNG's `onHide` only fires once its
   * close animation finishes — up to ~1-2s later — so resetting our own
   * `panelMode`/`selectedPractice` here too keeps the anchor guard in
   * `onChipHover` from silently blocking hover for that whole window.
   */
  private closePanel(): void {
    this.panelMode.set('info')
    this.selectedPractice.set(null)
    this.sessionPanelRef.hide()
  }

  private clearHideTimer(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer)
      this.hideTimer = null
    }
  }

  // Unscheduled stack actions
  async generateUnscheduled(): Promise<void> {
    if (!this.selectedTemplateId) return
    try {
      await this.practiceSvc.generate(this.selectedTemplateId, this.generateCount)
      await this.loadUnscheduled()
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant(generationErrorKey(err, 'calendar.bulk_generate.error')),
      })
    }
  }

  async start(practice: Practice): Promise<void> {
    const started = await this.practiceSvc.start(practice.id)
    void this.router.navigate(['/practices', started.id, 'execute'])
  }

  navigate(practice: Practice): void {
    void this.router.navigate(['/practices', practice.id, 'execute'])
  }

  async regenerateUnscheduled(id: string): Promise<void> {
    try {
      await this.practiceSvc.regenerate(id)
      await this.loadUnscheduled()
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant(generationErrorKey(err, 'calendar.panel.regenerate_error')),
      })
    }
  }

  async discard(id: string): Promise<void> {
    await this.practiceSvc.discard(id)
    await Promise.all([this.loadUnscheduled(), this.loadCalendarPeriod()])
  }

  // Assign date (unscheduled → calendar)
  openScheduleDialog(practice: Practice): void {
    this.schedulingPracticeId = practice.id
    this.scheduleDate = null
    this.scheduleLabel = ''
    this.scheduleDialogVisible = true
  }

  async saveSchedule(): Promise<void> {
    if (!this.schedulingPracticeId || !this.scheduleDate) return
    try {
      const dateStr = localDateStr(this.scheduleDate)
      await this.practiceSvc.schedule(
        this.schedulingPracticeId,
        dateStr,
        this.scheduleLabel || null,
      )
      this.scheduleDialogVisible = false
      await Promise.all([this.loadCalendarPeriod(), this.loadUnscheduled(), this.loadLabels()])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('calendar.schedule_error'),
      })
    }
  }

  // Bulk generate
  openBulkDialog(): void {
    this.bulkDialogVisible = true
  }

  async onBulkGenerated(): Promise<void> {
    await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])
  }

  async onBulkDiscarded(): Promise<void> {
    await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])
  }

  // Side panel actions
  panelStartAndClose(): void {
    const p = this.selectedPractice()
    this.closePanel()
    if (!p) return
    if (p.state === 'in_progress' || p.state === 'paused') {
      this.navigate(p)
    } else {
      void this.start(p)
    }
  }

  panelReschedule(): void {
    const p = this.selectedPractice()
    if (!p) return
    this.reschedulingPracticeId = p.id
    this.closePanel()
    this.rescheduleDate = p.scheduledDate ? new Date(p.scheduledDate) : null
    this.rescheduleLabel = p.label ?? ''
    this.rescheduleDialogVisible = true
  }

  async saveReschedule(): Promise<void> {
    if (!this.reschedulingPracticeId || !this.rescheduleDate) return
    try {
      const dateStr = localDateStr(this.rescheduleDate)
      await this.practiceSvc.schedule(
        this.reschedulingPracticeId,
        dateStr,
        this.rescheduleLabel || null,
      )
      this.rescheduleDialogVisible = false
      await Promise.all([this.loadCalendarPeriod(), this.loadLabels()])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('calendar.schedule_error'),
      })
    }
  }

  panelRegenerate(): void {
    const p = this.selectedPractice()
    if (!p) return
    this.confirmationService.confirm({
      message: this.t.instant('calendar.panel.regenerate_confirm'),
      accept: async () => {
        try {
          if (p.templateId) {
            const [newPractice] = await this.practiceSvc.generate(p.templateId, 1)
            if (p.scheduledDate) {
              const dateStr = (p.scheduledDate as string).slice(0, 10)
              await this.practiceSvc.schedule(newPractice.id, dateStr, p.label)
            }
          }
          // Only once the replacement exists: a failed generation must not lose the original.
          await this.practiceSvc.discard(p.id)
          this.closePanel()
          await this.loadCalendarPeriod()
        } catch (err) {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant(generationErrorKey(err, 'calendar.panel.regenerate_error')),
          })
        }
      },
    })
  }

  panelDelete(): void {
    const p = this.selectedPractice()
    if (!p) return
    this.confirmationService.confirm({
      message: this.t.instant('calendar.panel.delete_confirm'),
      accept: async () => {
        try {
          await this.practiceSvc.discard(p.id)
          this.closePanel()
          await Promise.all([this.loadCalendarPeriod(), this.loadUnscheduled()])
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('calendar.panel.delete_error'),
          })
        }
      },
    })
  }

  templateNameById(id: string | null): string {
    if (!id) return ''
    return this.templateMap().get(id) ?? id.slice(0, 8)
  }

  private weekStart(d: Date): Date {
    const day = d.getDay()
    const diff = day === 0 ? -6 : 1 - day
    const ws = new Date(d)
    ws.setDate(d.getDate() + diff)
    ws.setHours(0, 0, 0, 0)
    return ws
  }

  private async loadCalendarPeriod(): Promise<void> {
    const d = this.currentDate()
    const dates: string[] = []

    if (this.viewMode() === 'week') {
      const ws = this.weekStart(d)
      for (let i = 0; i < 7; i++) {
        const date = new Date(ws)
        date.setDate(ws.getDate() + i)
        dates.push(localDateStr(date))
      }
    } else {
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
      for (let day = 1; day <= lastDay; day++) {
        dates.push(localDateStr(new Date(d.getFullYear(), d.getMonth(), day)))
      }
    }

    const map = new Map<string, Practice[]>()
    await Promise.all(
      dates.map((dateStr) =>
        this.practiceSvc.getByDate(dateStr).then((practices) => {
          if (practices.length > 0) map.set(dateStr, practices)
        }),
      ),
    )
    this.allCalendarPractices.set(map)
  }

  private async loadUnscheduled(): Promise<void> {
    this.unscheduledPractices.set(await this.practiceSvc.getUnscheduled())
  }

  private async loadLabels(): Promise<void> {
    this.existingLabels.set(await this.practiceSvc.getLabels())
  }

  private async loadTemplates(): Promise<void> {
    const templates = await this.templateSvc.getAll()
    this.templates.set(templates)
    this.templateOptions.set(templates.map((t) => ({ value: t.id, label: t.name })))
    const map = new Map<string, string>()
    for (const t of templates) map.set(t.id, t.name)
    this.templateMap.set(map)
  }
}
