import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { AutoComplete, AutoCompleteSelectEvent } from 'primeng/autocomplete'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Textarea } from 'primeng/textarea'
import { MessageService } from 'primeng/api'
import { BookService } from '../../application/book.service'
import { BookReferenceService } from '../../application/book-reference.service'
import type { Book } from '../../domain/book'
import type { BookReference } from '../../domain/book-reference'

interface BufferedRef {
  bookId: string
  bookTitle: string
  pages: string
  notes: string
}

interface LiveRef extends BookReference {
  editingPages: string
  editingNotes: string
  dirty: boolean
}

@Component({
  selector: 'app-exercise-book-reference-panel',
  standalone: true,
  imports: [FormsModule, TranslatePipe, AutoComplete, Button, InputText, Textarea],
  providers: [MessageService],
  styles: [
    `
      .panel {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .panel-title {
        font-size: 0.9rem;
        font-weight: 700;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin: 0;
      }
      .search-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .search-row p-autocomplete {
        flex: 1;
      }
      .ref-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ref-item {
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        background: var(--surface-ground);
      }
      .ref-item-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ref-book-title {
        font-weight: 600;
        font-size: var(--text-sm);
        color: var(--primary-color);
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ref-fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .field-col {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field-label {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        font-weight: 600;
      }
      .ref-save-row {
        display: flex;
        justify-content: flex-end;
      }
      @media (max-width: 600px) {
        .ref-fields {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <div class="panel">
      <h4 class="panel-title">{{ 'exercise.section.books' | translate }}</h4>

      <!-- Search to add a book -->
      <div class="search-row">
        <p-autocomplete
          [(ngModel)]="searchQuery"
          [suggestions]="searchResults()"
          optionLabel="title"
          [placeholder]="'exercise.book_ref.search_placeholder' | translate"
          (completeMethod)="onSearch($event)"
          (onSelect)="onSelectBook($event)"
          [forceSelection]="true"
          appendTo="body"
          style="flex:1"
        />
      </div>

      <!-- Reference list -->
      @if (bufferedRefs().length > 0 || liveRefs().length > 0) {
        <div class="ref-list">
          <!-- Edit mode: live refs -->
          @for (ref of liveRefs(); track ref.id) {
            <div class="ref-item">
              <div class="ref-item-header">
                <span class="ref-book-title">{{ ref.bookTitle }}</span>
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  size="small"
                  (onClick)="deleteLiveRef(ref)"
                />
              </div>
              <div class="ref-fields">
                <div class="field-col">
                  <span class="field-label">{{ 'exercise.book_ref.pages' | translate }}</span>
                  <input
                    pInputText
                    [(ngModel)]="ref.editingPages"
                    [placeholder]="'exercise.book_ref.pages_placeholder' | translate"
                    (input)="ref.dirty = true"
                    style="width:100%"
                  />
                </div>
                <div class="field-col">
                  <span class="field-label">{{ 'exercise.book_ref.notes' | translate }}</span>
                  <input
                    pInputText
                    [(ngModel)]="ref.editingNotes"
                    [placeholder]="'exercise.book_ref.notes_placeholder' | translate"
                    (input)="ref.dirty = true"
                    style="width:100%"
                  />
                </div>
              </div>
              @if (ref.dirty) {
                <div class="ref-save-row">
                  <p-button
                    size="small"
                    [label]="'action.save' | translate"
                    (onClick)="saveLiveRef(ref)"
                  />
                </div>
              }
            </div>
          }
          <!-- Create mode: buffered refs -->
          @for (ref of bufferedRefs(); track ref.bookId) {
            <div class="ref-item">
              <div class="ref-item-header">
                <span class="ref-book-title">{{ ref.bookTitle }}</span>
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  size="small"
                  (onClick)="removeBuffered(ref)"
                />
              </div>
              <div class="ref-fields">
                <div class="field-col">
                  <span class="field-label">{{ 'exercise.book_ref.pages' | translate }}</span>
                  <input
                    pInputText
                    [(ngModel)]="ref.pages"
                    [placeholder]="'exercise.book_ref.pages_placeholder' | translate"
                    style="width:100%"
                  />
                </div>
                <div class="field-col">
                  <span class="field-label">{{ 'exercise.book_ref.notes' | translate }}</span>
                  <input
                    pInputText
                    [(ngModel)]="ref.notes"
                    [placeholder]="'exercise.book_ref.notes_placeholder' | translate"
                    style="width:100%"
                  />
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ExerciseBookReferencePanelComponent implements OnInit {
  @Input() exerciseId: string | null = null

  private readonly bookService = inject(BookService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly t = inject(TranslateService)

  readonly searchResults = signal<Book[]>([])
  readonly liveRefs = signal<LiveRef[]>([])
  readonly bufferedRefs = signal<BufferedRef[]>([])

  searchQuery: Book | null = null
  private alreadyAddedBookIds = new Set<string>()

  async ngOnInit(): Promise<void> {
    if (this.exerciseId) {
      await this.loadLiveRefs()
    }
  }

  async onSearch(event: { query: string }): Promise<void> {
    try {
      const books = await this.bookService.getAll(event.query)
      this.searchResults.set(books)
    } catch {
      this.searchResults.set([])
    }
  }

  onSelectBook(event: AutoCompleteSelectEvent): void {
    const book = event.value as Book
    if (this.alreadyAddedBookIds.has(book.id)) {
      setTimeout(() => {
        this.searchQuery = null
      }, 0)
      return
    }
    if (this.exerciseId) {
      void this.addLiveRef(book)
    } else {
      this.bufferedRefs.update((refs) => [
        ...refs,
        { bookId: book.id, bookTitle: book.title, pages: '', notes: '' },
      ])
      this.alreadyAddedBookIds.add(book.id)
    }
    setTimeout(() => {
      this.searchQuery = null
    }, 0)
  }

  removeBuffered(ref: BufferedRef): void {
    this.alreadyAddedBookIds.delete(ref.bookId)
    this.bufferedRefs.update((refs) => refs.filter((r) => r.bookId !== ref.bookId))
  }

  async deleteLiveRef(ref: LiveRef): Promise<void> {
    if (!this.exerciseId) return
    try {
      await this.bookRefService.delete(this.exerciseId, ref.id)
      this.alreadyAddedBookIds.delete(ref.bookId)
      this.liveRefs.update((refs) => refs.filter((r) => r.id !== ref.id))
    } catch {
      // error silently — parent handles toasts
    }
  }

  async saveLiveRef(ref: LiveRef): Promise<void> {
    if (!this.exerciseId) return
    try {
      const updated = await this.bookRefService.update(this.exerciseId, ref.id, {
        pages: ref.editingPages || null,
        notes: ref.editingNotes || null,
      })
      this.liveRefs.update((refs) =>
        refs.map((r) =>
          r.id === ref.id
            ? {
                ...updated,
                editingPages: updated.pages ?? '',
                editingNotes: updated.notes ?? '',
                dirty: false,
              }
            : r,
        ),
      )
    } catch {
      // error silently
    }
  }

  getBufferedRefs(): Array<{ bookId: string; pages: string | null; notes: string | null }> {
    return this.bufferedRefs().map((r) => ({
      bookId: r.bookId,
      pages: r.pages || null,
      notes: r.notes || null,
    }))
  }

  private async addLiveRef(book: Book): Promise<void> {
    if (!this.exerciseId) return
    try {
      const ref = await this.bookRefService.create(this.exerciseId, { bookId: book.id })
      this.liveRefs.update((refs) => [
        ...refs,
        { ...ref, editingPages: ref.pages ?? '', editingNotes: ref.notes ?? '', dirty: false },
      ])
      this.alreadyAddedBookIds.add(book.id)
    } catch {
      // error silently
    }
  }

  private async loadLiveRefs(): Promise<void> {
    if (!this.exerciseId) return
    try {
      const refs = await this.bookRefService.getByExercise(this.exerciseId)
      this.liveRefs.set(
        refs.map((r) => ({
          ...r,
          editingPages: r.pages ?? '',
          editingNotes: r.notes ?? '',
          dirty: false,
        })),
      )
      for (const r of refs) this.alreadyAddedBookIds.add(r.bookId)
    } catch {
      // silently fail on load
    }
  }
}
