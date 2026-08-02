import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmationService, MessageService } from 'primeng/api'
import { BookService } from '../../application/book.service'
import { BookReferenceService } from '../../application/book-reference.service'
import type { Book } from '../../domain/book'
import type { ExerciseReferenceRow } from '../../domain/book-reference'

@Component({
  selector: 'app-library-book-detail-page',
  standalone: true,
  imports: [TranslatePipe, Button, Toast, ConfirmDialog, Skeleton, RouterLink],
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
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .header-actions {
        display: flex;
        gap: 8px;
        flex-shrink: 0;
      }
      .page-content {
        display: flex;
        gap: 32px;
        padding: 24px;
        max-width: 800px;
      }
      .cover-col {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
        align-items: center;
      }
      .cover-img {
        width: 140px;
        height: 190px;
        object-fit: cover;
        border-radius: 6px;
        border: 1px solid var(--surface-border);
      }
      .cover-placeholder {
        width: 140px;
        height: 190px;
        border: 1px dashed var(--surface-border);
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-color-secondary);
        font-size: 2rem;
      }
      .info-col {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .book-title {
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--text-color);
        line-height: 1.3;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 16px;
        font-size: var(--text-sm);
      }
      .meta-label {
        color: var(--text-color-secondary);
        font-weight: 600;
        white-space: nowrap;
      }
      .meta-value {
        color: var(--text-color);
        word-break: break-word;
      }
      .meta-link {
        color: var(--primary-color);
        text-decoration: none;
      }
      .meta-link:hover {
        text-decoration: underline;
      }
      .notes-section {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .notes-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .notes-text {
        font-size: var(--text-sm);
        color: var(--text-color);
        white-space: pre-wrap;
        line-height: 1.6;
      }
      .exercises-section {
        padding: 24px;
        max-width: 800px;
      }
      .exercises-title {
        font-size: 1rem;
        font-weight: 700;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin: 0 0 12px;
      }
      .exercise-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-card);
        text-decoration: none;
        color: var(--text-color);
        transition: border-color 0.15s;
        margin-bottom: 6px;
      }
      .exercise-row:hover {
        border-color: var(--primary-color);
      }
      .exercise-name {
        font-weight: 600;
        font-size: var(--text-sm);
      }
      .exercise-pages {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      @media (max-width: 767px) {
        .page-content {
          flex-direction: column;
          padding: 16px;
          gap: 16px;
        }
        .cover-col {
          align-items: flex-start;
          flex-direction: row;
        }
        .cover-img,
        .cover-placeholder {
          width: 80px;
          height: 110px;
        }
        .sticky-header__bar {
          padding: 12px 16px;
        }
        .exercises-section {
          padding: 16px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ book()?.title ?? ('library.book.detail_title' | translate) }}</h1>
        <div class="header-actions">
          <p-button
            severity="secondary"
            icon="pi pi-arrow-left"
            [label]="'action.back' | translate"
            (onClick)="router.navigate(['/library/books'])"
          />
          @if (book()) {
            <p-button
              severity="secondary"
              icon="pi pi-pencil"
              [label]="'action.edit' | translate"
              (onClick)="router.navigate(['/library/books', book()!.id, 'edit'])"
            />
            <p-button
              severity="danger"
              icon="pi pi-trash"
              [label]="'action.delete' | translate"
              (onClick)="confirmDelete()"
            />
          }
        </div>
      </div>
    </div>

    @if (loading()) {
      <div style="padding:24px; display:flex; flex-direction:column; gap:16px;">
        <p-skeleton height="200px" width="140px" />
        <p-skeleton height="32px" width="60%" />
        <p-skeleton height="16px" width="40%" />
        <p-skeleton height="16px" width="30%" />
      </div>
    } @else if (book(); as b) {
      <div class="page-content">
        <div class="cover-col">
          @if (b.coverUrl) {
            <img class="cover-img" [src]="b.coverUrl" [alt]="b.title" />
          } @else {
            <div class="cover-placeholder"><i class="pi pi-book"></i></div>
          }
        </div>

        <div class="info-col">
          <div class="book-title">{{ b.title }}</div>

          <div class="meta-grid">
            @if (b.author) {
              <span class="meta-label">{{ 'library.book.field.author' | translate }}</span>
              <span class="meta-value">{{ b.author }}</span>
            }
            @if (b.year) {
              <span class="meta-label">{{ 'library.book.field.year' | translate }}</span>
              <span class="meta-value">{{ b.year }}</span>
            }
            @if (b.publisher) {
              <span class="meta-label">{{ 'library.book.field.publisher' | translate }}</span>
              <span class="meta-value">{{ b.publisher }}</span>
            }
            @if (b.edition) {
              <span class="meta-label">{{ 'library.book.field.edition' | translate }}</span>
              <span class="meta-value">{{ b.edition }}</span>
            }
            @if (b.isbn) {
              <span class="meta-label">{{ 'library.book.field.isbn' | translate }}</span>
              <span class="meta-value">{{ b.isbn }}</span>
            }
            @if (b.url) {
              <span class="meta-label">{{ 'library.book.field.url' | translate }}</span>
              <a class="meta-value meta-link" [href]="b.url" target="_blank" rel="noopener">{{
                b.url
              }}</a>
            }
          </div>

          @if (b.notes) {
            <div class="notes-section">
              <span class="notes-label">{{ 'library.book.field.notes' | translate }}</span>
              <span class="notes-text">{{ b.notes }}</span>
            </div>
          }
        </div>
      </div>

      @if (exercises().length > 0) {
        <div class="exercises-section">
          <h3 class="exercises-title">{{ 'library.book.exercises_title' | translate }}</h3>
          @for (ex of exercises(); track ex.exerciseId) {
            <a class="exercise-row" [routerLink]="['/exercises', ex.exerciseId, 'edit']">
              <span class="exercise-name">{{ ex.exerciseName }}</span>
              @if (ex.pages) {
                <span class="exercise-pages">p. {{ ex.pages }}</span>
              }
            </a>
          }
        </div>
      }
    }
  `,
})
export class LibraryBookDetailPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly bookService = inject(BookService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly book = signal<Book | null>(null)
  readonly exercises = signal<ExerciseReferenceRow[]>([])
  readonly loading = signal(false)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (!id) return
    this.loading.set(true)
    try {
      const [b, exs] = await Promise.all([
        this.bookService.getById(id),
        this.bookRefService.getByBook(id),
      ])
      this.book.set(b)
      this.exercises.set(exs)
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

  confirmDelete(): void {
    const b = this.book()
    if (!b) return
    this.confirmationService.confirm({
      message: this.t.instant('library.book.delete_confirm', { title: b.title }),
      accept: async () => {
        try {
          await this.bookService.delete(b.id)
          void this.router.navigate(['/library/books'])
        } catch (err) {
          const affectedExercises =
            err instanceof HttpErrorResponse
              ? (err.error?.affectedExercises as number | undefined)
              : undefined
          if (affectedExercises !== undefined) {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('library.book.delete_blocked', {
                title: b.title,
                count: affectedExercises,
              }),
            })
          } else {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('common.error'),
              detail: this.t.instant('library.book.delete_error'),
            })
          }
        }
      },
    })
  }
}
