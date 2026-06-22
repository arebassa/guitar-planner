import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { CategoryService } from '../../application/category.service'
import { CategoryCardComponent } from './category-card.component'
import type { CategoryType } from '../../domain/category'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    InputText,
    Message,
    Skeleton,
    Toast,
    ConfirmDialog,
    CategoryCardComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .categories-layout {
        display: flex;
        gap: 24px;
        padding: 24px;
      }

      .filter-panel {
        width: 220px;
        flex-shrink: 0;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
      }

      .filter-label {
        display: block;
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-color-secondary);
        margin-bottom: 10px;
      }

      .filter-pills {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .filter-pill {
        display: block;
        width: 100%;
        text-align: left;
        padding: 8px 14px;
        border-radius: var(--radius-sm);
        border: none;
        background: transparent;
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
        font-weight: 500;
        cursor: pointer;
        font-family: inherit;
        transition:
          background 0.15s,
          color 0.15s;
      }

      .filter-pill:hover {
        background: var(--surface-hover);
        color: var(--text-color);
      }

      .filter-pill.active {
        background: var(--primary-color);
        color: var(--primary-color-text);
        font-weight: 600;
      }

      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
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

      .skeleton-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .card-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .empty-cta {
        display: flex;
        flex-direction: column;
        gap: 16px;
        align-items: flex-start;
      }

      @media (max-width: 767px) {
        .categories-layout {
          flex-direction: column;
          padding: 16px;
          gap: 16px;
        }

        .filter-panel {
          width: 100%;
          position: static;
        }

        .filter-pills {
          flex-direction: row;
          flex-wrap: wrap;
        }

        .filter-pill {
          width: auto;
          display: inline-flex;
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

    <div class="categories-layout">
      <aside class="filter-panel">
        <span class="filter-label">{{ 'category.filter.label' | translate }}</span>
        <div class="filter-pills">
          @for (opt of filterOptions; track opt.value) {
            <button
              class="filter-pill"
              [class.active]="selectedType() === opt.value"
              (click)="selectedType.set(opt.value)"
            >
              {{ opt.labelKey | translate }}
            </button>
          }
        </div>
      </aside>

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'category.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'category.subtitle' | translate }}</p>
          </div>
          <p-button
            icon="pi pi-plus"
            [label]="'category.new' | translate"
            (onClick)="router.navigate(['/categories/new'])"
          />
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'category.search_placeholder' | translate"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>

        @if (loading()) {
          <div class="skeleton-list">
            <p-skeleton height="56px" styleClass="w-full" />
            <p-skeleton height="56px" styleClass="w-full" />
            <p-skeleton height="56px" styleClass="w-full" />
          </div>
        } @else if (filteredTree().length === 0) {
          @if (searchQuery() || selectedType()) {
            <p-message severity="info" [text]="'category.empty_filtered' | translate" />
          } @else {
            <div class="empty-cta">
              <p-message severity="info" [text]="'category.empty' | translate" />
              <p-button
                [label]="'category.new' | translate"
                (onClick)="router.navigate(['/categories/new'])"
              />
            </div>
          }
        } @else {
          <div class="card-list">
            @for (node of filteredTree(); track node.id) {
              <app-category-card
                [node]="node"
                [expanded]="expanded()"
                [depth]="0"
                (toggleExpand)="onToggleExpand($event)"
                (editRequested)="router.navigate(['/categories', $event, 'edit'])"
                (archiveRequested)="onArchive($event)"
              />
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class CategoriesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly categoryService = inject(CategoryService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly tree = signal<CategoryTreeNode[]>([])
  readonly loading = signal(true)
  readonly selectedType = signal<CategoryType | null>(null)
  readonly searchQuery = signal('')
  readonly expanded = signal<Set<string>>(new Set())

  readonly filterOptions: { value: CategoryType | null; labelKey: string }[] = [
    { value: null, labelKey: 'category.filter.all' },
    { value: 'exercise', labelKey: 'category.filter.exercise' },
    { value: 'tip', labelKey: 'category.filter.tip' },
    { value: 'shared', labelKey: 'category.filter.shared' },
  ]

  readonly filteredTree = computed<CategoryTreeNode[]>(() => {
    const type = this.selectedType()
    const q = this.searchQuery().trim().toLowerCase()
    const filter = (node: CategoryTreeNode): CategoryTreeNode | null => {
      const children = node.children.map(filter).filter(Boolean) as CategoryTreeNode[]
      const typeMatch = !type || node.type === type
      const nameMatch = !q || node.name.toLowerCase().includes(q)
      if (!typeMatch && children.length === 0) return null
      if (!nameMatch && children.length === 0) return null
      return { ...node, children }
    }
    return this.tree().map(filter).filter(Boolean) as CategoryTreeNode[]
  })

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onToggleExpand(id: string): void {
    const next = new Set(this.expanded())
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    this.expanded.set(next)
  }

  onArchive(node: CategoryTreeNode): void {
    this.confirmationService.confirm({
      header: this.t.instant('category.archive_confirm_header'),
      message: this.t.instant('category.archive_confirm_message', { name: node.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.categoryService.archive(node.id)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('category.archived_ok'),
          })
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('category.archive_error'),
          })
        }
      },
    })
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.tree.set(await this.categoryService.getAll())
    } catch {
      this.messageService.add({ severity: 'error', summary: this.t.instant('category.load_error') })
    } finally {
      this.loading.set(false)
    }
  }
}
