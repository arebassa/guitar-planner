import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { FloatLabel } from 'primeng/floatlabel'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

@Component({
  selector: 'app-library-chords-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    InputText,
    FloatLabel,
    Message,
    Skeleton,
    Toast,
    ConfirmDialog,
  ],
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
      .search-bar {
        max-width: 360px;
      }
      .chord-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .chord-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .chord-name {
        font-weight: 600;
      }
      .chord-card__actions {
        display: flex;
        gap: 4px;
      }
      .inline-form {
        display: flex;
        align-items: flex-end;
        gap: 12px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        flex-wrap: wrap;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .inline-form {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ 'library.chord.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.chord.new' | translate"
          (onClick)="showCreateForm()"
        />
      </div>
    </div>

    <div class="page-content">
      <!-- Search -->
      <div class="search-bar">
        <span class="p-input-icon-left" style="width: 100%">
          <i class="pi pi-search"></i>
          <input
            pInputText
            [placeholder]="'library.chord.search_placeholder' | translate"
            [(ngModel)]="searchQuery"
            (ngModelChange)="onSearch($event)"
            style="width: 100%"
          />
        </span>
      </div>

      <!-- Create / Edit form -->
      @if (showForm()) {
        <div class="inline-form">
          <p-floatlabel style="flex: 1; min-width: 200px">
            <input
              pInputText
              id="field-chord-name"
              [(ngModel)]="formName"
              style="width: 100%"
              (keyup.enter)="onFormSave()"
            />
            <label for="field-chord-name">{{ 'library.chord.field.name' | translate }}</label>
          </p-floatlabel>
          <div style="display: flex; gap: 8px">
            <p-button
              [outlined]="true"
              severity="secondary"
              [label]="'action.cancel' | translate"
              (onClick)="cancelForm()"
            />
            <p-button
              [label]="'action.save' | translate"
              [disabled]="!formName.trim()"
              (onClick)="onFormSave()"
            />
          </div>
        </div>
      }

      <!-- Loading -->
      @if (loading()) {
        @for (_ of [1, 2, 3]; track $index) {
          <p-skeleton height="44px" styleClass="w-full" />
        }
      }

      <!-- Empty -->
      @else if (!loading() && filteredChords().length === 0) {
        <p-message severity="info" [text]="'library.chord.empty' | translate" />
      }

      <!-- List -->
      @else {
        <div class="chord-list">
          @for (chord of filteredChords(); track chord.id) {
            <div class="chord-card">
              @if (editingId() === chord.id) {
                <input
                  pInputText
                  [(ngModel)]="formName"
                  style="flex: 1; margin-right: 12px"
                  (keyup.enter)="onFormSave()"
                />
              } @else {
                <span class="chord-name">{{ chord.name }}</span>
              }
              <div class="chord-card__actions">
                @if (editingId() === chord.id) {
                  <p-button
                    [text]="true"
                    icon="pi pi-check"
                    [ariaLabel]="'action.save' | translate"
                    (onClick)="onFormSave()"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-times"
                    [ariaLabel]="'action.cancel' | translate"
                    (onClick)="cancelForm()"
                  />
                } @else {
                  <p-button
                    [text]="true"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="startEdit(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(chord)"
                  />
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class LibraryChordsPageComponent implements OnInit {
  private readonly chordService = inject(ChordService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly loading = signal(false)
  readonly showForm = signal(false)
  readonly editingId = signal<string | null>(null)

  chords = signal<Chord[]>([])
  filteredChords = signal<Chord[]>([])
  searchQuery = ''
  formName = ''

  async ngOnInit(): Promise<void> {
    await this.loadChords()
  }

  showCreateForm(): void {
    this.editingId.set(null)
    this.formName = ''
    this.showForm.set(true)
  }

  startEdit(chord: Chord): void {
    this.showForm.set(false)
    this.editingId.set(chord.id)
    this.formName = chord.name
  }

  cancelForm(): void {
    this.showForm.set(false)
    this.editingId.set(null)
    this.formName = ''
  }

  async onFormSave(): Promise<void> {
    if (!this.formName.trim()) return
    try {
      const editingId = this.editingId()
      if (editingId) {
        await this.chordService.update(editingId, this.formName.trim())
      } else {
        await this.chordService.create(this.formName.trim())
      }
      this.cancelForm()
      await this.loadChords()
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.save_error'),
      })
    }
  }

  onSearch(query: string): void {
    const q = query.toLowerCase()
    this.filteredChords.set(
      q ? this.chords().filter((c) => c.name.toLowerCase().includes(q)) : this.chords(),
    )
  }

  confirmDelete(chord: Chord): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.chord.delete_confirm', { name: chord.name }),
      accept: async () => {
        try {
          await this.chordService.delete(chord.id)
          await this.loadChords()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.chord.delete_error'),
          })
        }
      },
    })
  }

  private async loadChords(): Promise<void> {
    this.loading.set(true)
    try {
      const chords = await this.chordService.search('')
      this.chords.set(chords)
      this.filteredChords.set(chords)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
