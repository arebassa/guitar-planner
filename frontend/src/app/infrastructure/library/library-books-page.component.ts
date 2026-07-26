import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { BookService } from '../../application/book.service'
import { CategoryService } from '../../application/category.service'
import { CategoryFilterNodeComponent } from '../exercises/category-filter-node.component'
import type { Book } from '../../domain/book'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-library-books-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Toast,
    ConfirmDialog,
    CategoryFilterNodeComponent,
    LibraryIndexShellComponent,
    FilterSectionComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .books-layout {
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

      .category-filter-tree {
        display: flex;
        flex-direction: column;
        gap: 2px;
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

      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .search-input {
        width: 100%;
      }

      .book-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .book-card {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        cursor: pointer;
        transition: border-color 0.15s;
      }

      .book-card:hover {
        border-color: var(--primary-color);
      }

      .book-cover {
        width: 48px;
        height: 64px;
        object-fit: cover;
        border-radius: 4px;
        flex-shrink: 0;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
      }

      .book-cover-placeholder {
        width: 48px;
        height: 64px;
        flex-shrink: 0;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-color-secondary);
        font-size: 1.2rem;
      }

      .book-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .book-title {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .book-meta {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .book-categories {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 2px;
      }

      .category-chip {
        font-size: 0.7rem;
        padding: 1px 6px;
        border-radius: 10px;
        background: var(--primary-color);
        color: var(--primary-color-text);
        font-weight: 500;
      }

      .book-actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .book-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 12px;
      }
      .book-grid-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 16px 16px 8px;
        min-height: 180px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        cursor: pointer;
        transition: border-color 0.15s;
      }
      .book-grid-card:hover {
        border-color: var(--primary-color);
      }
      .book-grid-card__title {
        font-size: var(--text-base);
        font-weight: 700;
        color: var(--primary-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .book-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }
      .book-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
      }

      @media (max-width: 767px) {
        .books-layout {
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

        .book-meta {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-library-index-shell
      titleKey="library.book.title"
      subtitleKey="library.book.subtitle"
      searchPlaceholderKey="library.book.search_placeholder"
      emptyKey="library.book.empty"
      emptyFilteredKey="library.book.empty"
      clearFiltersKey="library.book.filter.clear"
      newLabelKey="library.book.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="books().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      skeletonHeight="80px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="onSearch($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/books/new'])"
    >
      <div filters>
        <app-filter-section
          storageNamespace="library.books"
          sectionKey="categories"
          labelKey="library.book.filter.categories"
          [summary]="selectedCategoryName()"
        >
          <div class="category-filter-tree">
            @for (node of categoryTree(); track node.id) {
              <app-category-filter-node
                [node]="node"
                [expanded]="categoryExpanded()"
                [selectedId]="selectedCategoryId()"
                [depth]="0"
                (toggleExpand)="toggleCategoryExpand($event)"
                (selectCategory)="selectCategory($event)"
              />
            }
          </div>
        </app-filter-section>
      </div>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="book-list">
            @for (book of books(); track book.id) {
              <div class="book-card" (click)="viewDetail(book)">
                @if (book.coverUrl) {
                  <img class="book-cover" [src]="book.coverUrl" [alt]="book.title" />
                } @else {
                  <div class="book-cover-placeholder">
                    <i class="pi pi-book"></i>
                  </div>
                }
                <div class="book-info">
                  <span class="book-title">{{ book.title }}</span>
                  @if (book.author || book.year) {
                    <span class="book-meta">{{ bookMeta(book) }}</span>
                  }
                  @if (book.publisher) {
                    <span class="book-meta">{{ book.publisher }}</span>
                  }
                  @if (bookCategoryNames(book).length > 0) {
                    <div class="book-categories">
                      @for (name of bookCategoryNames(book); track name) {
                        <span class="category-chip">{{ name }}</span>
                      }
                    </div>
                  }
                </div>
                <div class="book-actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewDetail(book)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/books', book.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateBook(book)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(book)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="book-grid">
            @for (book of books(); track book.id) {
              <div class="book-grid-card" (click)="viewDetail(book)">
                <span class="book-grid-card__title">{{ book.title }}</span>
                @if (book.author || book.year) {
                  <span class="book-grid-card__meta">{{ bookMeta(book) }}</span>
                }
                @if (book.publisher) {
                  <span class="book-grid-card__meta">{{ book.publisher }}</span>
                }
                <div class="book-grid-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewDetail(book)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/books', book.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateBook(book)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(book)"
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
export class LibraryBooksPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly bookService = inject(BookService)
  private readonly categoryService = inject(CategoryService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly books = signal<Book[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly categoryTree = signal<CategoryTreeNode[]>([])
  readonly selectedCategoryId = signal<string | null>(null)
  readonly categoryExpanded = signal<Set<string>>(new Set())

  private readonly categoryNameMap = signal<Map<string, string>>(new Map())
  private searchTimer: ReturnType<typeof setTimeout> | null = null

  readonly hasActiveFilters = computed(
    () => this.searchQuery().length > 0 || this.selectedCategoryId() !== null,
  )

  readonly selectedCategoryName = computed<string | null>(() => {
    const id = this.selectedCategoryId()
    return id ? (this.categoryNameMap().get(id) ?? null) : null
  })

  async ngOnInit(): Promise<void> {
    const [, cats] = await Promise.all([this.load(), this.loadCategories()])
    void cats
  }

  onSearch(value: string): void {
    this.searchQuery.set(value)
    if (this.searchTimer) clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => void this.load(), 300)
  }

  toggleCategoryExpand(id: string): void {
    this.categoryExpanded.update((set) => {
      const next = new Set(set)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  selectCategory(id: string | null): void {
    this.selectedCategoryId.set(id)
    void this.load()
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedCategoryId.set(null)
    void this.load()
  }

  viewDetail(book: Book): void {
    void this.router.navigate(['/library/books', book.id])
  }

  async duplicateBook(book: Book): Promise<void> {
    try {
      const copy = await this.bookService.create({
        title: `${this.t.instant('library.book.duplicate_prefix')} ${book.title}`,
        author: book.author,
        publisher: book.publisher,
        year: book.year,
        edition: book.edition,
        isbn: book.isbn,
        url: book.url,
        notes: book.notes,
        categoryIds: [...book.categoryIds],
      })
      await this.load()
      void this.router.navigate(['/library/books', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.book.duplicate_error'),
      })
    }
  }

  confirmDelete(book: Book): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.book.delete_confirm', { title: book.title }),
      accept: async () => {
        try {
          await this.bookService.delete(book.id)
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.book.delete_error'),
          })
        }
      },
    })
  }

  bookMeta(book: Book): string {
    return [book.author, book.year].filter((v) => v !== null && v !== undefined).join(' · ')
  }

  bookCategoryNames(book: Book): string[] {
    const map = this.categoryNameMap()
    return book.categoryIds.map((id) => map.get(id)).filter((n): n is string => n !== undefined)
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      const catId = this.selectedCategoryId()
      const result = await this.bookService.getAll(
        this.searchQuery() || undefined,
        catId ? [catId] : undefined,
      )
      this.books.set(result)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.book.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private async loadCategories(): Promise<void> {
    try {
      const tree = await this.categoryService.getAll()
      this.categoryTree.set(tree)
      const map = new Map<string, string>()
      this.flattenCategoryTree(tree, map)
      this.categoryNameMap.set(map)
    } catch {
      // non-fatal — filter just won't show categories
    }
  }

  private flattenCategoryTree(nodes: CategoryTreeNode[], map: Map<string, string>): void {
    for (const node of nodes) {
      map.set(node.id, node.name)
      if (node.children.length) this.flattenCategoryTree(node.children, map)
    }
  }
}
