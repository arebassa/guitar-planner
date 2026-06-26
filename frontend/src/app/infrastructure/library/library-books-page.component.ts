import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { InputText } from 'primeng/inputtext'
import { ConfirmationService, MessageService } from 'primeng/api'
import { BookService } from '../../application/book.service'
import type { Book } from '../../domain/book'

@Component({
  selector: 'app-library-books-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Message, Skeleton, Toast, ConfirmDialog, InputText],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      .search-input {
        width: 100%;
        max-width: 480px;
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
      .book-actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar {
          padding: 12px 16px;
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

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ 'library.book.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.book.new' | translate"
          (onClick)="router.navigate(['/library/books/new'])"
        />
      </div>
    </div>

    <div class="page-content">
      <input
        pInputText
        class="search-input"
        [placeholder]="'library.book.search_placeholder' | translate"
        [ngModel]="searchQuery()"
        (ngModelChange)="onSearch($event)"
      />

      @if (loading()) {
        @for (_ of [1, 2, 3, 4]; track $index) {
          <p-skeleton height="80px" styleClass="w-full" />
        }
      } @else if (books().length === 0) {
        <p-message severity="info" [text]="'library.book.empty' | translate" />
      } @else {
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
                  <span class="book-meta">
                    {{ bookMeta(book) }}
                  </span>
                }
                @if (book.publisher) {
                  <span class="book-meta">{{ book.publisher }}</span>
                }
              </div>
              <div class="book-actions" (click)="$event.stopPropagation()">
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  (onClick)="router.navigate(['/library/books', book.id, 'edit'])"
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
    </div>
  `,
})
export class LibraryBooksPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly bookService = inject(BookService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly books = signal<Book[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')

  private searchTimer: ReturnType<typeof setTimeout> | null = null

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onSearch(value: string): void {
    this.searchQuery.set(value)
    if (this.searchTimer) clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => void this.load(), 300)
  }

  viewDetail(book: Book): void {
    void this.router.navigate(['/library/books', book.id])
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

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      const result = await this.bookService.getAll(this.searchQuery() || undefined)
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
}
