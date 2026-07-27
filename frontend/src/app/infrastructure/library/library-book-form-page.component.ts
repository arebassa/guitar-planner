import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { InputText } from 'primeng/inputtext'
import { Textarea } from 'primeng/textarea'
import { InputNumber } from 'primeng/inputnumber'
import { TreeSelect } from 'primeng/treeselect'
import { MessageService } from 'primeng/api'
import type { TreeNode } from 'primeng/api'
import { BookService } from '../../application/book.service'
import { CategoryService } from '../../application/category.service'
import { toTreeNodes, findNodesByIds } from '../exercises/forms/exercise-form-base.utils'
import type { Book } from '../../domain/book'
import { TreeSelectReliableCloseDirective } from '../shared/tree-select-reliable-close.directive'

@Component({
  selector: 'app-library-book-form-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Toast,
    InputText,
    Textarea,
    InputNumber,
    TreeSelect,
    TreeSelectReliableCloseDirective,
  ],
  providers: [MessageService],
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
        flex: 1;
      }
      .header-actions {
        display: flex;
        gap: 8px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
        max-width: 640px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .field label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .field input,
      .field textarea {
        width: 100%;
      }
      .field-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      .cover-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .cover-preview {
        width: 80px;
        height: 110px;
        object-fit: cover;
        border-radius: 4px;
        border: 1px solid var(--surface-border);
      }
      .cover-placeholder {
        width: 80px;
        height: 110px;
        border: 1px dashed var(--surface-border);
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-color-secondary);
        font-size: 1.5rem;
      }
      .file-input {
        display: none;
      }
      .error-text {
        color: var(--red-500);
        font-size: var(--text-sm);
        margin-top: 4px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .field-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ (isEdit() ? 'library.book.edit_title' : 'library.book.new_title') | translate }}</h1>
        <div class="header-actions">
          <p-button
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="cancel()"
          />
          <p-button [label]="'action.save' | translate" [loading]="saving()" (onClick)="save()" />
        </div>
      </div>
    </div>

    <div class="page-content">
      <!-- Title -->
      <div class="field">
        <label for="book-title">{{ 'library.book.field.title' | translate }} *</label>
        <input
          pInputText
          id="book-title"
          [(ngModel)]="title"
          [placeholder]="'library.book.field.title_placeholder' | translate"
        />
        @if (titleError()) {
          <span class="error-text">{{ 'validation.book.title_required' | translate }}</span>
        }
      </div>

      <!-- Author + Year -->
      <div class="field-row">
        <div class="field">
          <label for="book-author">{{ 'library.book.field.author' | translate }}</label>
          <input
            pInputText
            id="book-author"
            [(ngModel)]="author"
            [placeholder]="'library.book.field.author_placeholder' | translate"
          />
        </div>
        <div class="field">
          <label for="book-year">{{ 'library.book.field.year' | translate }}</label>
          <p-inputnumber
            inputId="book-year"
            [(ngModel)]="year"
            [useGrouping]="false"
            [min]="1000"
            [max]="2100"
            [placeholder]="'library.book.field.year_placeholder' | translate"
          />
        </div>
      </div>

      <!-- Publisher + Edition -->
      <div class="field-row">
        <div class="field">
          <label for="book-publisher">{{ 'library.book.field.publisher' | translate }}</label>
          <input
            pInputText
            id="book-publisher"
            [(ngModel)]="publisher"
            [placeholder]="'library.book.field.publisher_placeholder' | translate"
          />
        </div>
        <div class="field">
          <label for="book-edition">{{ 'library.book.field.edition' | translate }}</label>
          <input
            pInputText
            id="book-edition"
            [(ngModel)]="edition"
            [placeholder]="'library.book.field.edition_placeholder' | translate"
          />
        </div>
      </div>

      <!-- ISBN -->
      <div class="field">
        <label for="book-isbn">{{ 'library.book.field.isbn' | translate }}</label>
        <input
          pInputText
          id="book-isbn"
          [(ngModel)]="isbn"
          [placeholder]="'library.book.field.isbn_placeholder' | translate"
        />
      </div>

      <!-- URL -->
      <div class="field">
        <label for="book-url">{{ 'library.book.field.url' | translate }}</label>
        <input
          pInputText
          id="book-url"
          [(ngModel)]="url"
          [placeholder]="'library.book.field.url_placeholder' | translate"
        />
      </div>

      <!-- Notes -->
      <div class="field">
        <label for="book-notes">{{ 'library.book.field.notes' | translate }}</label>
        <textarea
          pTextarea
          id="book-notes"
          [(ngModel)]="notes"
          rows="4"
          [placeholder]="'library.book.field.notes_placeholder' | translate"
        ></textarea>
      </div>

      <!-- Categories -->
      <div class="field">
        <label for="book-categories">{{ 'library.book.field.categories' | translate }}</label>
        <p-treeselect
          appTreeSelectReliableClose
          inputId="book-categories"
          [(ngModel)]="selectedCategoryNodes"
          [options]="categoryTreeNodes()"
          selectionMode="checkbox"
          [placeholder]="'library.book.field.categories_placeholder' | translate"
          display="chip"
          appendTo="body"
          style="width: 100%"
        />
      </div>

      <!-- Cover -->
      @if (isEdit()) {
        <div class="field cover-section">
          <label>{{ 'library.book.field.cover' | translate }}</label>
          @if (coverUrl()) {
            <img class="cover-preview" [src]="coverUrl()" alt="cover" />
          } @else {
            <div class="cover-placeholder"><i class="pi pi-image"></i></div>
          }
          <input
            #fileInput
            type="file"
            class="file-input"
            accept="image/jpeg,image/png,image/gif,image/webp"
            (change)="onFileChange($event)"
          />
          <p-button
            severity="secondary"
            icon="pi pi-upload"
            [label]="'library.book.field.cover_upload' | translate"
            (onClick)="fileInput.click()"
          />
        </div>
      }
    </div>
  `,
})
export class LibraryBookFormPageComponent implements OnInit {
  private readonly bookService = inject(BookService)
  private readonly categoryService = inject(CategoryService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly isEdit = signal(false)
  readonly saving = signal(false)
  readonly titleError = signal(false)
  readonly coverUrl = signal<string | null>(null)
  readonly categoryTreeNodes = signal<TreeNode[]>([])

  private bookId: string | null = null

  title = ''
  author = ''
  publisher = ''
  year: number | null = null
  edition = ''
  isbn = ''
  url = ''
  notes = ''
  selectedCategoryNodes: TreeNode[] = []

  async ngOnInit(): Promise<void> {
    try {
      const cats = await this.categoryService.getAll()
      this.categoryTreeNodes.set(toTreeNodes(cats))
    } catch {
      // non-fatal
    }

    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.isEdit.set(true)
      this.bookId = id
      try {
        const book = await this.bookService.getById(id)
        this.populateForm(book)
      } catch {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.book.load_error'),
        })
      }
    }
  }

  cancel(): void {
    void this.router.navigate(['/library/books'])
  }

  async save(): Promise<void> {
    if (!this.title.trim()) {
      this.titleError.set(true)
      return
    }
    this.titleError.set(false)
    this.saving.set(true)
    const categoryIds = this.selectedCategoryNodes.map((n) => n['key'] as string).filter(Boolean)
    try {
      if (this.isEdit() && this.bookId) {
        await this.bookService.update(this.bookId, {
          title: this.title.trim(),
          author: this.author.trim() || null,
          publisher: this.publisher.trim() || null,
          year: this.year,
          edition: this.edition.trim() || null,
          isbn: this.isbn.trim() || null,
          url: this.url.trim() || null,
          notes: this.notes.trim() || null,
          categoryIds,
        })
        void this.router.navigate(['/library/books', this.bookId])
      } else {
        const created = await this.bookService.create({
          title: this.title.trim(),
          author: this.author.trim() || null,
          publisher: this.publisher.trim() || null,
          year: this.year,
          edition: this.edition.trim() || null,
          isbn: this.isbn.trim() || null,
          url: this.url.trim() || null,
          notes: this.notes.trim() || null,
          categoryIds,
        })
        void this.router.navigate(['/library/books', created.id])
      }
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.book.save_error'),
      })
    } finally {
      this.saving.set(false)
    }
  }

  async onFileChange(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file || !this.bookId) return
    try {
      const updated = await this.bookService.uploadCover(this.bookId, file)
      this.coverUrl.set(updated.coverUrl)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.book.cover_error'),
      })
    }
  }

  private populateForm(book: Book): void {
    this.title = book.title
    this.author = book.author ?? ''
    this.publisher = book.publisher ?? ''
    this.year = book.year
    this.edition = book.edition ?? ''
    this.isbn = book.isbn ?? ''
    this.url = book.url ?? ''
    this.notes = book.notes ?? ''
    this.coverUrl.set(book.coverUrl)
    this.selectedCategoryNodes = findNodesByIds(this.categoryTreeNodes(), new Set(book.categoryIds))
  }
}
