import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { SweepDrillService } from '../../application/sweep-drill.service'
import type { SweepDrill } from '../../domain/sweep-drill'

type TimerMode = 'countdown' | 'free'
const TIMER_MODES: TimerMode[] = ['countdown', 'free']

@Component({
  selector: 'app-library-sweep-drills-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    InputText,
    Message,
    Skeleton,
    Tag,
    Toast,
    ConfirmDialog,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .filter-panel {
        width: 220px;
        flex-shrink: 0;
        padding: 24px 16px;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
        height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
      }
      .filter-section {
        margin-bottom: 20px;
      }
      .filter-section-title {
        display: block;
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--text-color-secondary);
        margin-bottom: 8px;
      }
      .clear-btn {
        display: block;
        width: 100%;
        text-align: left;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        margin-bottom: 16px;
        background: none;
        border: none;
        padding: 0;
        font-family: inherit;
      }
      .clear-btn.active {
        color: var(--primary-color);
        font-weight: 600;
      }
      .quality-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .quality-chip {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .quality-chip:hover:not(.quality-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .quality-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .header-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .page-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
      }
      .page-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .search-bar {
        width: 100%;
      }
      .search-input {
        width: 100%;
      }
      .drill-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .drill-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        transition: border-color 0.15s;
      }
      .drill-row:hover {
        border-color: var(--surface-hover);
      }
      .drill-row__info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .drill-row__name {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
      }
      .drill-row__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .drill-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          height: auto;
          padding: 16px;
        }
        .main-area {
          padding: 16px;
        }
        .page-header {
          flex-direction: column;
          gap: 12px;
        }
        .drill-row__tags {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="page-layout">
      <aside class="filter-panel">
        <div class="filter-section">
          <button class="clear-btn" [class.active]="hasActiveFilters()" (click)="clearFilters()">
            {{ 'library.sweep_drill.filter.clear' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">
            {{ 'library.sweep_drill.filter.timer_mode' | translate }}
          </span>
          <div class="quality-chips">
            @for (mode of timerModes; track mode) {
              <button
                type="button"
                class="quality-chip"
                [class.quality-chip--active]="selectedTimerModes().has(mode)"
                (click)="toggleTimerMode(mode)"
              >
                {{ 'library.sweep_drill.timer.' + mode | translate }}
              </button>
            }
          </div>
        </div>
      </aside>

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.sweep_drill.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.sweep_drill.subtitle' | translate }}</p>
          </div>
          <div class="header-actions">
            <p-button
              icon="pi pi-plus"
              [label]="'library.sweep_drill.new' | translate"
              (onClick)="router.navigate(['/library/sweep-drills/new'])"
            />
          </div>
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.sweep_drill.search_placeholder' | translate"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </div>

        @if (loading()) {
          @for (_ of [1, 2, 3, 4, 5]; track $index) {
            <p-skeleton height="68px" styleClass="w-full mb-2" />
          }
        } @else if (filteredDrills().length === 0) {
          <p-message
            severity="info"
            [text]="
              hasActiveFilters()
                ? ('library.sweep_drill.empty_filtered' | translate)
                : ('library.sweep_drill.empty' | translate)
            "
          />
        } @else {
          <div class="drill-list">
            @for (drill of filteredDrills(); track drill.id) {
              <div class="drill-row">
                <div class="drill-row__info">
                  <span class="drill-row__name">{{ drill.name }}</span>
                  <div class="drill-row__tags">
                    <p-tag [value]="fretRangeLabel(drill)" severity="secondary" />
                    <p-tag
                      [value]="'library.sweep_drill.timer.' + drill.timer.mode | translate"
                      severity="info"
                    />
                    <p-tag [value]="stringsLabel(drill)" severity="secondary" />
                    <p-tag [value]="noteCountLabel(drill)" severity="secondary" />
                  </div>
                </div>
                <div class="drill-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="editDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(drill)"
                  />
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class LibrarySweepDrillsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly sweepDrillService = inject(SweepDrillService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly timerModes = TIMER_MODES
  readonly allDrills = signal<SweepDrill[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTimerModes = signal<Set<TimerMode>>(new Set())

  readonly filteredDrills = computed<SweepDrill[]>(() => {
    let result = this.allDrills()
    const q = this.searchQuery().trim().toLowerCase()
    if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
    const modes = this.selectedTimerModes()
    if (modes.size > 0) result = result.filter((d) => modes.has(d.timer.mode))
    return result
  })

  readonly hasActiveFilters = computed<boolean>(
    () => this.searchQuery().trim().length > 0 || this.selectedTimerModes().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await this.loadData()
  }

  toggleTimerMode(mode: TimerMode): void {
    const next = new Set(this.selectedTimerModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedTimerModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedTimerModes.set(new Set())
  }

  fretRangeLabel(drill: SweepDrill): string {
    return `${drill.fretFrom}–${drill.fretTo}`
  }

  stringsLabel(drill: SweepDrill): string {
    return `${drill.strings.length} ${this.t.instant('library.sweep_drill.strings_label')}`
  }

  noteCountLabel(drill: SweepDrill): string {
    return drill.noteCount === null
      ? this.t.instant('library.sweep_drill.open_session')
      : `${drill.noteCount} ${this.t.instant('library.sweep_drill.notes_label')}`
  }

  editDrill(drill: SweepDrill): void {
    void this.router.navigate(['/library/sweep-drills', drill.id, 'edit'])
  }

  confirmDelete(drill: SweepDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.sweep_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.sweepDrillService.delete(drill.id)
          await this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.sweep_drill.delete_error'),
          })
        }
      },
    })
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      this.allDrills.set(await this.sweepDrillService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.sweep_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
