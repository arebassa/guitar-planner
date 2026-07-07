import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmationService, MessageService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import type { ChecklistTemplate } from '../../domain/checklist-template'

@Component({
  selector: 'app-library-checklist-templates-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    ConfirmDialog,
    Tag,
    Toast,
    LibraryIndexShellComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }

      .filter-panel {
        width: 240px;
        flex-shrink: 0;
        padding: 24px 20px;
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

      .tag-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .tag-chip {
        height: 26px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .tag-chip:hover:not(.tag-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .tag-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }

      .main-area {
        flex: 1;
        min-width: 0;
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

      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .search-bar {
        display: flex;
      }

      .search-input {
        width: 100%;
      }

      /* ── LIST MODE ── */

      .template-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .template-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }

      .template-row__main {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .template-row__name {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .template-row__desc {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .template-row__meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }

      .template-row__count {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        white-space: nowrap;
      }

      .template-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }

      /* ── GRID MODE ── */

      .template-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }

      .template-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        cursor: pointer;
        transition: border-color 0.15s;
        min-height: 120px;
      }

      .template-card:hover {
        border-color: var(--primary-color);
      }

      .template-card__header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }

      .template-card__name {
        font-size: var(--text-base);
        font-weight: 700;
        color: var(--primary-color);
        line-height: 1.2;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .template-card__count {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        flex-shrink: 0;
        white-space: nowrap;
      }

      .template-card__desc {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        line-height: 1.4;
        margin: 0 0 6px;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .template-card__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 6px;
      }

      .template-tag {
        font-size: 11px;
        border-radius: 10px;
        padding: 1px 8px;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
      }

      .template-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }

      .template-card:hover .template-card__actions {
        opacity: 1;
      }

      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }

        .filter-panel {
          width: 100%;
          position: static;
          height: auto;
        }

        .main-area {
          padding: 16px;
        }

        .page-header {
          flex-direction: column;
          gap: 12px;
        }

        .template-row__meta {
          display: none;
        }

        .template-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-library-index-shell
      titleKey="library.checklist_template.title"
      subtitleKey="library.checklist_template.subtitle"
      searchPlaceholderKey="library.checklist_template.search_placeholder"
      emptyKey="library.checklist_template.empty"
      emptyFilteredKey="library.checklist_template.empty_filtered"
      clearFiltersKey="library.checklist_template.filter.clear"
      newLabelKey="library.checklist_template.new"
      viewGridAriaLabelKey="library.checklist_template.view_grid"
      viewListAriaLabelKey="library.checklist_template.view_list"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredTemplates().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/checklist-templates/new'])"
    >
      <div filters>
        @if (allTags().length > 0) {
          <div class="filter-section">
            <span class="filter-section-title">
              {{ 'library.checklist_template.filter.tags' | translate }}
            </span>
            <div class="tag-chips">
              @for (tag of allTags(); track tag) {
                <button
                  type="button"
                  class="tag-chip"
                  [class.tag-chip--active]="selectedTags().has(tag)"
                  (click)="toggleTag(tag)"
                >
                  {{ tag }}
                </button>
              }
            </div>
          </div>
        }
      </div>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="template-list">
            @for (template of filteredTemplates(); track template.id) {
              <div class="template-row">
                <div class="template-row__main">
                  <span class="template-row__name">{{ template.name }}</span>
                  @if (template.description) {
                    <span class="template-row__desc">{{ stripHtml(template.description) }}</span>
                  }
                </div>
                <div class="template-row__meta">
                  <span class="template-row__count">
                    {{
                      'library.checklist_template.item_count'
                        | translate: { count: template.items.length }
                    }}
                  </span>
                  @for (tag of template.tags; track tag) {
                    <p-tag [value]="tag" severity="secondary" />
                  }
                </div>
                <div class="template-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewTemplate(template)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="
                      router.navigate(['/library/checklist-templates', template.id, 'edit'])
                    "
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateTemplate(template)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(template)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="template-grid">
            @for (template of filteredTemplates(); track template.id) {
              <div class="template-card" (click)="viewTemplate(template)">
                <div class="template-card__header">
                  <span class="template-card__name">{{ template.name }}</span>
                  <span class="template-card__count">
                    {{
                      'library.checklist_template.item_count'
                        | translate: { count: template.items.length }
                    }}
                  </span>
                </div>
                @if (template.description) {
                  <p class="template-card__desc">{{ stripHtml(template.description) }}</p>
                }
                @if (template.tags.length > 0) {
                  <div class="template-card__tags">
                    @for (tag of template.tags; track tag) {
                      <span class="template-tag">{{ tag }}</span>
                    }
                  </div>
                }
                <div class="template-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewTemplate(template)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="
                      router.navigate(['/library/checklist-templates', template.id, 'edit'])
                    "
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateTemplate(template)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(template)"
                  />
                </div>
              </div>
            }
          </div>
        }
      </ng-container>
    </app-library-index-shell>
  `,
})
export class LibraryChecklistTemplatesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(ChecklistTemplateService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly allTemplates = signal<ChecklistTemplate[]>([])
  readonly allTags = signal<string[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTags = signal<Set<string>>(new Set())
  readonly viewMode = signal<'list' | 'grid'>('list')

  readonly filteredTemplates = computed<ChecklistTemplate[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const tags = this.selectedTags()
    return this.allTemplates().filter((tpl) => {
      if (q && !tpl.name.toLowerCase().includes(q)) return false
      if (tags.size > 0 && ![...tags].every((tag) => tpl.tags.includes(tag))) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () => this.searchQuery().length > 0 || this.selectedTags().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await this.loadData()
  }

  toggleTag(tag: string): void {
    const next = new Set(this.selectedTags())
    if (next.has(tag)) next.delete(tag)
    else next.add(tag)
    this.selectedTags.set(next)
  }

  stripHtml(html: string | null): string {
    if (!html) return ''
    const el = document.createElement('div')
    el.innerHTML = html
    return el.textContent ?? el.innerText ?? ''
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedTags.set(new Set())
  }

  viewTemplate(template: ChecklistTemplate): void {
    void this.router.navigate(['/library/checklist-templates', template.id])
  }

  async duplicateTemplate(template: ChecklistTemplate): Promise<void> {
    try {
      const copy = await this.service.create({
        name: `${this.t.instant('library.checklist_template.duplicate_prefix')} ${template.name}`,
        description: template.description,
        tags: [...template.tags],
        items: [...template.items],
      })
      await this.loadData()
      void this.router.navigate(['/library/checklist-templates', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.checklist_template.duplicate_error'),
      })
    }
  }

  confirmDelete(template: ChecklistTemplate): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.checklist_template.delete_confirm', { name: template.name }),
      accept: async () => {
        try {
          await this.service.delete(template.id)
          await this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.checklist_template.delete_error'),
          })
        }
      },
    })
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      const [templates, tags] = await Promise.all([this.service.getAll(), this.service.getTags()])
      this.allTemplates.set(templates)
      this.allTags.set(tags)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.checklist_template.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
