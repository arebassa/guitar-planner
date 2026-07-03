import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { MessageService, ConfirmationService } from 'primeng/api'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { DegreesDrill, AdvanceMode } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'

@Component({
  selector: 'app-library-degrees-drills-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Tag,
    InputText,
    Message,
    Skeleton,
    Toast,
    ConfirmDialog,
  ],
  providers: [MessageService, ConfirmationService],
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
      .w-full {
        width: 100%;
      }
      .mb-2 {
        margin-bottom: 8px;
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
            {{ 'library.degrees_drill.filter.clear' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.degrees_drill.filter.advance_mode' | translate
          }}</span>
          <div class="quality-chips">
            @for (mode of advanceModeFilters; track mode) {
              <button
                class="quality-chip"
                type="button"
                [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
                (click)="toggleAdvanceMode(mode)"
              >
                {{ 'library.degrees_drill.advance.' + mode | translate }}
              </button>
            }
          </div>
        </div>
      </aside>

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.degrees_drill.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.degrees_drill.subtitle' | translate }}</p>
          </div>
          <div class="header-actions">
            <p-button
              icon="pi pi-plus"
              [label]="'library.degrees_drill.new' | translate"
              (onClick)="router.navigate(['/library/degrees-drills/new'])"
            />
          </div>
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.degrees_drill.search_placeholder' | translate"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </div>

        @if (loading()) {
          @for (_ of [1, 2, 3, 4, 5]; track _) {
            <p-skeleton height="68px" styleClass="w-full mb-2" />
          }
        } @else if (filteredDrills().length === 0) {
          <p-message
            severity="info"
            [text]="
              (hasActiveFilters()
                ? 'library.degrees_drill.empty_filtered'
                : 'library.degrees_drill.empty'
              ) | translate
            "
          />
        } @else {
          <div class="drill-list">
            @for (drill of filteredDrills(); track drill.id) {
              <div class="drill-row">
                <div class="drill-row__info">
                  <span class="drill-row__name">{{ drill.name }}</span>
                  <div class="drill-row__tags">
                    <p-tag
                      [value]="scaleNameById().get(drill.scaleId) ?? drill.scaleId"
                      severity="secondary"
                    />
                    <p-tag
                      [value]="'library.degrees_drill.advance.' + drill.advanceMode | translate"
                      severity="info"
                    />
                    <p-tag
                      [value]="
                        drill.sequenceLength +
                        ' ' +
                        ('library.degrees_drill.sequence_length_label' | translate)
                      "
                      severity="secondary"
                    />
                    <p-tag
                      [value]="
                        drill.selectedDegrees.length +
                        ' ' +
                        ('library.degrees_drill.degrees_count_label' | translate)
                      "
                      severity="secondary"
                    />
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
export class LibraryDegreesDrillsPageComponent implements OnInit {
  readonly allDrills = signal<DegreesDrill[]>([])
  readonly availableScales = signal<Scale[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedAdvanceModes = signal<Set<AdvanceMode>>(new Set())

  readonly advanceModeFilters: AdvanceMode[] = ['bpm', 'manual']

  readonly filteredDrills = computed<DegreesDrill[]>(() => {
    let result = this.allDrills()
    const q = this.searchQuery().trim().toLowerCase()
    if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
    if (this.selectedAdvanceModes().size > 0)
      result = result.filter((d) => this.selectedAdvanceModes().has(d.advanceMode))
    return result
  })

  readonly hasActiveFilters = computed<boolean>(
    () => this.searchQuery().trim().length > 0 || this.selectedAdvanceModes().size > 0,
  )

  readonly scaleNameById = computed<Map<string, string>>(
    () => new Map(this.availableScales().map((s) => [s.id, s.name])),
  )

  private readonly degreesDrillService = inject(DegreesDrillService)
  private readonly scaleService = inject(ScaleService)
  readonly router = inject(Router)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  ngOnInit(): void {
    this.loadData()
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      const [drills, scales] = await Promise.all([
        this.degreesDrillService.getAll(),
        this.scaleService.getAll(),
      ])
      this.allDrills.set(drills)
      this.availableScales.set(scales)
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.degrees_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  toggleAdvanceMode(mode: AdvanceMode): void {
    const next = new Set(this.selectedAdvanceModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedAdvanceModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedAdvanceModes.set(new Set())
  }

  editDrill(drill: DegreesDrill): void {
    this.router.navigate(['/library/degrees-drills', drill.id, 'edit'])
  }

  confirmDelete(drill: DegreesDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.degrees_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.degreesDrillService.delete(drill.id)
          this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            detail: this.t.instant('library.degrees_drill.delete_error'),
          })
        }
      },
    })
  }
}
