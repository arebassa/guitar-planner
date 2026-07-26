import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'

import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { IndexShellComponent } from '../shared/index-shell.component'
import { RowCardComponent } from '../shared/row-card.component'
import { GridCardComponent } from '../shared/grid-card.component'
import type { CardAction, MetaChip } from '../shared/card.model'
import { ScaleTypeService } from '../../application/scale-type.service'
import type { ScaleTypeWithCount } from '../../domain/scale'
import { INTERVAL_LABELS } from '../../domain/scale'

@Component({
  selector: 'app-library-scale-types-page',
  standalone: true,
  imports: [
    FormsModule,
    Toast,
    ConfirmDialog,
    IndexShellComponent,
    RowCardComponent,
    GridCardComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        flex-direction: column;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .main-area {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 20px;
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
      .search-bar {
        display: flex;
      }
      .search-input {
        width: 100%;
      }
      .type-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .type-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      @media (max-width: 767px) {
        .main-area {
          padding: 16px;
        }
        .page-header {
          flex-direction: column;
          gap: 12px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-index-shell
      titleKey="library.scale_type.title"
      subtitleKey="library.scale_type.subtitle"
      searchPlaceholderKey="library.scale_type.search_placeholder"
      emptyKey="library.scale_type.empty"
      emptyFilteredKey="library.scale_type.empty_filtered"
      clearFiltersKey="library.scale_type.filter.clear"
      newLabelKey="library.scale_type.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="scaleTypes().length > 0"
      [hasActiveFilters]="searchQuery.length > 0"
      [searchQuery]="searchQuery"
      skeletonHeight="52px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="onSearch($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/scale-types/new'])"
    >
      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="type-list">
            @for (st of scaleTypes(); track st.id) {
              <app-row-card
                [title]="st.name"
                [metaChips]="typeMetaChips(st)"
                [actions]="typeActions(st)"
                (rowClick)="router.navigate(['/library/scale-types', st.id, 'edit'])"
              />
            }
          </div>
        } @else {
          <div class="type-grid">
            @for (st of scaleTypes(); track st.id) {
              <app-grid-card
                [title]="st.name"
                [metaChips]="typeGridMetaChips(st)"
                [actions]="typeActions(st)"
                (cardClick)="router.navigate(['/library/scale-types', st.id, 'edit'])"
              />
            }
          </div>
        }
      </ng-container>
    </app-index-shell>
  `,
})
export class LibraryScaleTypesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(ScaleTypeService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly scaleTypes = signal<ScaleTypeWithCount[]>([])
  readonly loading = signal(false)
  searchQuery = ''

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onSearch(value: string): void {
    this.searchQuery = value
    void this.load()
  }

  clearFilters(): void {
    this.searchQuery = ''
    void this.load()
  }

  intervalLabels(intervals: number[]): string[] {
    return intervals.map((i) => INTERVAL_LABELS[i])
  }

  typeMetaChips(st: ScaleTypeWithCount): MetaChip[] {
    const chips: MetaChip[] = this.intervalLabels(st.intervals).map((label) => ({
      label,
      severity: label === '1' ? 'contrast' : 'secondary',
    }))
    chips.push({
      label: this.t.instant('library.scale_type.scale_count', { count: st.scaleCount }),
    })
    return chips
  }

  typeGridMetaChips(st: ScaleTypeWithCount): MetaChip[] {
    const chips: MetaChip[] = this.intervalLabels(st.intervals).map((label) => ({
      label,
      severity: label === '1' ? 'contrast' : 'secondary',
    }))
    chips.push({
      label: `${st.intervals.length} ${this.t.instant('library.scale_type.notes_label')}`,
    })
    return chips
  }

  typeActions(st: ScaleTypeWithCount): CardAction[] {
    return [
      {
        icon: 'pi pi-pencil',
        ariaLabel: this.t.instant('action.edit'),
        onClick: () => void this.router.navigate(['/library/scale-types', st.id, 'edit']),
      },
      {
        icon: 'pi pi-trash',
        ariaLabel: this.t.instant('action.delete'),
        severity: 'danger',
        disabled: st.scaleCount > 0,
        tooltip:
          st.scaleCount > 0
            ? this.t.instant('library.scale_type.delete_blocked', { count: st.scaleCount })
            : null,
        onClick: () => this.confirmDelete(st),
      },
    ]
  }

  confirmDelete(st: ScaleTypeWithCount): void {
    if (st.scaleCount > 0) return
    this.confirmationService.confirm({
      message: this.t.instant('library.scale_type.delete_confirm', { name: st.name }),
      accept: async () => {
        try {
          await this.service.delete(st.id)
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.scale_type.delete_error'),
          })
        }
      },
    })
  }

  async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.scaleTypes.set(await this.service.getAll({ q: this.searchQuery || undefined }))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale_type.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
