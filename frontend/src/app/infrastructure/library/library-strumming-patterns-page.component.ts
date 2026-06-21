import { Component, OnInit, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

@Component({
  selector: 'app-library-strumming-patterns-page',
  standalone: true,
  imports: [TranslatePipe, Button, Message, Skeleton, Toast, ConfirmDialog],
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
      .pattern-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .pattern-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .pattern-card__info {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .pattern-name {
        font-weight: 600;
      }
      .pattern-meta {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .pattern-card__actions {
        display: flex;
        gap: 4px;
      }
      @media (max-width: 767px) {
        .page-content {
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
        <h1>{{ 'library.strumming_pattern.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.strumming_pattern.new' | translate"
          (onClick)="router.navigate(['/library/strumming-patterns/new'])"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        @for (_ of [1, 2, 3]; track $index) {
          <p-skeleton height="60px" styleClass="w-full" />
        }
      } @else if (patterns().length === 0) {
        <p-message severity="info" [text]="'library.strumming_pattern.empty' | translate" />
      } @else {
        <div class="pattern-list">
          @for (pattern of patterns(); track pattern.id) {
            <div class="pattern-card">
              <div class="pattern-card__info">
                <span class="pattern-name">{{ pattern.name }}</span>
                <span class="pattern-meta">
                  {{ pattern.timeSignature }} · {{ pattern.bars }}
                  {{ 'exercise.strumming.bars' | translate }}
                </span>
              </div>
              <div class="pattern-card__actions">
                <p-button
                  [text]="true"
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  (onClick)="router.navigate(['/library/strumming-patterns', pattern.id, 'edit'])"
                />
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  [ariaLabel]="'action.delete' | translate"
                  (onClick)="confirmDelete(pattern)"
                />
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class LibraryStrummingPatternsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly strummingPatternService = inject(StrummingPatternService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly patterns = signal<StrummingPattern[]>([])
  readonly loading = signal(false)

  async ngOnInit(): Promise<void> {
    await this.loadPatterns()
  }

  confirmDelete(pattern: StrummingPattern): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.strumming_pattern.delete_confirm', { name: pattern.name }),
      accept: async () => {
        try {
          await this.strummingPatternService.delete(pattern.id)
          await this.loadPatterns()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.strumming_pattern.delete_error'),
          })
        }
      },
    })
  }

  private async loadPatterns(): Promise<void> {
    this.loading.set(true)
    try {
      this.patterns.set(await this.strummingPatternService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
