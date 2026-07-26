import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { InputText } from 'primeng/inputtext'
import { Tooltip } from 'primeng/tooltip'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TemplateService } from '../../application/template.service'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { TemplateTableComponent } from './template-table.component'
import { TemplateListComponent } from './template-list.component'
import { TemplateDetailComponent } from './template-detail.component'
import type { PracticeTemplate } from '../../domain/template'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'

type DurationBucketId = 'short' | 'medium' | 'long'
type BlockBucketId = 'few' | 'some' | 'many'

const DURATION_BUCKETS: {
  id: DurationBucketId
  labelKey: string
  matches: (m: number) => boolean
}[] = [
  { id: 'short', labelKey: 'template.filter.duration_short', matches: (m) => m < 30 },
  { id: 'medium', labelKey: 'template.filter.duration_medium', matches: (m) => m >= 30 && m <= 60 },
  { id: 'long', labelKey: 'template.filter.duration_long', matches: (m) => m > 60 },
]

const BLOCK_BUCKETS: { id: BlockBucketId; labelKey: string; matches: (n: number) => boolean }[] = [
  { id: 'few', labelKey: 'template.filter.blocks_few', matches: (n) => n <= 3 },
  { id: 'some', labelKey: 'template.filter.blocks_some', matches: (n) => n >= 4 && n <= 6 },
  { id: 'many', labelKey: 'template.filter.blocks_many', matches: (n) => n >= 7 },
]

@Component({
  selector: 'app-templates-page',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    Button,
    ToggleSwitch,
    InputText,
    Tooltip,
    Toast,
    ConfirmDialog,
    FilterSectionComponent,
    TemplateTableComponent,
    TemplateListComponent,
    TemplateDetailComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .templates-layout {
        display: flex;
        align-items: flex-start;
      }
      .filter-panel {
        width: 240px;
        flex: 0 0 240px;
        position: sticky;
        top: var(--topnav-height, 56px);
        height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
        padding: 20px 16px;
      }
      .clear-filters-row {
        margin-bottom: 20px;
      }
      .filter-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .filter-chip {
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color);
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 13px;
        cursor: pointer;
      }
      .filter-chip--active {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--primary-color-text);
      }
      .filter-divider {
        border-top: 1px solid var(--surface-border);
        margin: 16px 0;
      }
      .filter-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
        font-size: 14px;
        color: var(--text-color-secondary);
        cursor: pointer;
      }
      .clear-link {
        background: none;
        border: none;
        padding: 0;
        font-size: 13px;
        color: var(--text-color-secondary);
        cursor: default;
        opacity: 0.5;
      }
      .clear-link.active {
        color: var(--primary-color);
        cursor: pointer;
        opacity: 1;
      }
      .main-area {
        flex: 1 1 auto;
        min-width: 0;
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
      .view-toggle {
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color-secondary);
        border-radius: 6px;
        width: 36px;
        height: 36px;
        display: none;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      @media (min-width: 768px) {
        .view-toggle {
          display: inline-flex;
        }
      }
      .view-toggle:hover {
        color: var(--text-color);
      }
      .search-bar {
        margin: 16px 0 8px;
      }
      .search-input {
        width: 100%;
      }
      @media (max-width: 767px) {
        .templates-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          border-bottom: 1px solid var(--surface-border);
          height: auto;
        }
        .main-area {
          padding: 16px;
        }
        .page-header {
          flex-direction: column;
          gap: 12px;
        }
      }
      .desktop-only {
        display: none;
      }
      .mobile-only {
        display: block;
      }
      @media (min-width: 768px) {
        .desktop-only {
          display: block;
        }
        .mobile-only {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="templates-layout">
      @if (!selected()) {
        <aside class="filter-panel">
          <div class="clear-filters-row">
            <button class="clear-link" [class.active]="hasActiveFilters()" (click)="clearFilters()">
              {{ 'template.filter.clear' | translate }}
            </button>
          </div>

          <app-filter-section
            storageNamespace="templates"
            sectionKey="duration"
            labelKey="template.filter.duration"
            [summary]="selectedDurationBuckets().size || null"
          >
            <div class="filter-chips">
              @for (b of durationBuckets; track b.id) {
                <button
                  type="button"
                  class="filter-chip"
                  [class.filter-chip--active]="selectedDurationBuckets().has(b.id)"
                  (click)="onDurationBucketToggle(b.id)"
                >
                  {{ b.labelKey | translate }}
                </button>
              }
            </div>
          </app-filter-section>

          <app-filter-section
            storageNamespace="templates"
            sectionKey="blocks"
            labelKey="template.filter.blocks"
            [summary]="selectedBlockBuckets().size || null"
          >
            <div class="filter-chips">
              @for (b of blockBuckets; track b.id) {
                <button
                  type="button"
                  class="filter-chip"
                  [class.filter-chip--active]="selectedBlockBuckets().has(b.id)"
                  (click)="onBlockBucketToggle(b.id)"
                >
                  {{ b.labelKey | translate }}
                </button>
              }
            </div>
          </app-filter-section>

          <div class="filter-divider"></div>

          <div class="filter-check-row" (click)="onArchivedToggleRowClick($event)">
            <p-toggleswitch
              [(ngModel)]="showArchivedVal"
              (onChange)="toggleArchived()"
              inputId="tplArch"
            />
            <span>{{ 'template.show_archived' | translate }}</span>
          </div>
        </aside>
      }

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'template.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'template.subtitle' | translate }}</p>
          </div>
          <div class="header-actions">
            @if (!selected()) {
              <button
                type="button"
                class="view-toggle"
                [pTooltip]="
                  (viewMode() === 'table' ? 'template.view_grid' : 'template.view_table')
                    | translate
                "
                tooltipPosition="bottom"
                [attr.aria-label]="
                  (viewMode() === 'table' ? 'template.view_grid' : 'template.view_table')
                    | translate
                "
                (click)="toggleViewMode()"
              >
                <i [class]="'pi ' + (viewMode() === 'table' ? 'pi-th-large' : 'pi-list')"></i>
              </button>
            }
            <p-button
              icon="pi pi-plus"
              [label]="'template.add' | translate"
              (onClick)="createTemplate()"
            />
          </div>
        </div>

        @if (selected()) {
          <app-template-detail [template]="selected()!" (closed)="selected.set(null)" />
        } @else {
          <div class="search-bar">
            <input
              pInputText
              class="search-input"
              [placeholder]="'template.search_placeholder' | translate"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </div>

          <div class="desktop-only">
            @if (viewMode() === 'table') {
              <app-template-table
                [templates]="filteredTemplates()"
                [emptyMessageKey]="emptyMessageKey()"
                (selected)="selected.set($event)"
                (editRequested)="onEdit($event)"
                (duplicated)="onDuplicate($event)"
                (archived)="confirmArchive($event)"
                (deleted)="confirmDelete($event)"
              />
            } @else {
              <app-template-list
                layout="grid"
                [templates]="filteredTemplates()"
                [emptyMessageKey]="emptyMessageKey()"
                (selected)="selected.set($event)"
                (editRequested)="onEdit($event)"
                (duplicated)="onDuplicate($event)"
                (archived)="confirmArchive($event)"
                (deleted)="confirmDelete($event)"
              />
            }
          </div>
          <div class="mobile-only">
            <app-template-list
              layout="stack"
              [templates]="filteredTemplates()"
              [emptyMessageKey]="emptyMessageKey()"
              (selected)="selected.set($event)"
              (editRequested)="onEdit($event)"
              (duplicated)="onDuplicate($event)"
              (archived)="confirmArchive($event)"
              (deleted)="confirmDelete($event)"
            />
          </div>
        }
      </div>
    </div>
  `,
})
export class TemplatesPageComponent implements OnInit {
  private readonly templateSvc = inject(TemplateService)
  private readonly router = inject(Router)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly durationBuckets = DURATION_BUCKETS
  readonly blockBuckets = BLOCK_BUCKETS

  templates = signal<PracticeTemplate[]>([])
  showArchived = signal(false)
  selected = signal<PracticeTemplate | null>(null)
  showArchivedVal = false
  searchQuery = signal('')
  viewMode = signal<'table' | 'grid'>('table')
  selectedDurationBuckets = signal<ReadonlySet<DurationBucketId>>(new Set())
  selectedBlockBuckets = signal<ReadonlySet<BlockBucketId>>(new Set())

  readonly hasActiveFilters = computed(
    () => this.selectedDurationBuckets().size > 0 || this.selectedBlockBuckets().size > 0,
  )

  readonly filteredTemplates = computed(() => {
    const query = this.searchQuery().trim().toLowerCase()
    const durationBucketIds = this.selectedDurationBuckets()
    const blockBucketIds = this.selectedBlockBuckets()

    return this.templates().filter((t) => {
      if (query && !t.name.toLowerCase().includes(query)) return false

      if (durationBucketIds.size > 0) {
        const matchesDuration = DURATION_BUCKETS.some(
          (b) => durationBucketIds.has(b.id) && b.matches(t.totalDurationMinutes),
        )
        if (!matchesDuration) return false
      }

      if (blockBucketIds.size > 0) {
        const matchesBlocks = BLOCK_BUCKETS.some(
          (b) => blockBucketIds.has(b.id) && b.matches(t.blocks.length),
        )
        if (!matchesBlocks) return false
      }

      return true
    })
  })

  readonly emptyMessageKey = computed(() =>
    this.searchQuery().trim() || this.hasActiveFilters()
      ? 'template.empty_filtered'
      : 'template.empty',
  )

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleArchived(): void {
    this.showArchived.set(this.showArchivedVal)
    this.load()
  }

  onArchivedToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.showArchivedVal = !this.showArchivedVal
    this.toggleArchived()
  }

  toggleViewMode(): void {
    this.viewMode.set(this.viewMode() === 'table' ? 'grid' : 'table')
  }

  onDurationBucketToggle(id: DurationBucketId): void {
    this.selectedDurationBuckets.update((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  onBlockBucketToggle(id: BlockBucketId): void {
    this.selectedBlockBuckets.update((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  clearFilters(): void {
    this.selectedDurationBuckets.set(new Set())
    this.selectedBlockBuckets.set(new Set())
  }

  createTemplate(): void {
    void this.router.navigate(['/templates/new'])
  }

  onEdit(template: PracticeTemplate): void {
    void this.router.navigate(['/templates', template.id, 'edit'])
  }

  async onDuplicate(id: string): Promise<void> {
    await this.templateSvc.duplicate(id)
    await this.load()
  }

  confirmArchive(id: string): void {
    const template = this.templates().find((t) => t.id === id)
    if (!template) return
    this.confirmationService.confirm({
      header: this.t.instant('template.archive_confirm_header'),
      message: this.t.instant('template.archive_confirm_message', { name: template.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.templateSvc.archive(id)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('template.archived_ok'),
          })
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('template.archive_error'),
          })
        }
      },
    })
  }

  confirmDelete(id: string): void {
    const template = this.templates().find((t) => t.id === id)
    if (!template) return
    this.confirmationService.confirm({
      header: this.t.instant('template.delete_confirm_header'),
      message: this.t.instant('template.delete_confirm_message', { name: template.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.templateSvc.delete(id)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('template.deleted_ok'),
          })
          await this.load()
        } catch (err) {
          const blocked = err instanceof HttpErrorResponse && err.status === 409
          this.messageService.add({
            severity: 'error',
            summary: blocked
              ? this.t.instant('template.delete_blocked')
              : this.t.instant('template.delete_error'),
          })
        }
      },
    })
  }

  private async load(): Promise<void> {
    this.templates.set(await this.templateSvc.getAll(this.showArchived()))
  }
}
