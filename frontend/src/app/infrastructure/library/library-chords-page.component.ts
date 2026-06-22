import { Component, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { FloatLabel } from 'primeng/floatlabel'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Dialog } from 'primeng/dialog'
import { TableModule, Table } from 'primeng/table'
import { IconField } from 'primeng/iconfield'
import { InputIcon } from 'primeng/inputicon'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

const NOTES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const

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
    Dialog,
    TableModule,
    IconField,
    InputIcon,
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
        padding: 24px;
      }
      .table-caption {
        display: flex;
        justify-content: flex-end;
        padding-bottom: 8px;
      }
      .note-nav {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 6px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-top: none;
        border-radius: 0 0 6px 6px;
        background: var(--surface-card);
      }
      .note-btn {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        border: 1.5px solid var(--surface-border);
        background: transparent;
        color: var(--text-color);
        font-weight: 700;
        font-size: 0.95rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          background 0.15s,
          color 0.15s,
          border-color 0.15s;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .note-btn:hover:not(.note-btn--active) {
        background: var(--surface-hover);
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .note-btn--active {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--primary-color-text);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .table-caption {
          justify-content: stretch;
        }
        .note-btn {
          width: 34px;
          height: 34px;
          font-size: 0.85rem;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <!-- Create dialog -->
    <p-dialog
      [(visible)]="showForm"
      [modal]="true"
      [header]="'library.chord.new' | translate"
      [style]="{ width: '360px' }"
      [closable]="true"
      (onHide)="cancelForm()"
    >
      <div style="padding: 8px 0 16px">
        <p-floatlabel style="width: 100%">
          <input
            pInputText
            id="field-chord-name"
            [(ngModel)]="formName"
            style="width: 100%"
            (keyup.enter)="onFormSave()"
            autofocus
          />
          <label for="field-chord-name">{{ 'library.chord.field.name' | translate }}</label>
        </p-floatlabel>
      </div>
      <ng-template #footer>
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
      </ng-template>
    </p-dialog>

    <!-- Sticky header -->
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
      @if (loading()) {
        @for (_ of [1, 2, 3, 4, 5]; track $index) {
          <p-skeleton height="44px" styleClass="w-full" style="margin-bottom: 4px" />
        }
      } @else {
        <p-table
          #dt
          [value]="filteredByNote()"
          [globalFilterFields]="['name']"
          sortField="name"
          [sortOrder]="1"
          stripedRows
          [tableStyle]="{ 'min-width': '20rem' }"
        >
          <ng-template #caption>
            <div class="table-caption">
              <p-iconfield>
                <p-inputicon styleClass="pi pi-search" />
                <input
                  pInputText
                  [placeholder]="'library.chord.search_placeholder' | translate"
                  (input)="dt.filterGlobal($any($event.target).value, 'contains')"
                />
              </p-iconfield>
            </div>
          </ng-template>

          <ng-template #header>
            <tr>
              <th pSortableColumn="name">
                {{ 'library.chord.col.name' | translate }}
                <p-sortIcon field="name" />
              </th>
              <th style="width: 6rem"></th>
            </tr>
          </ng-template>

          <ng-template #body let-chord>
            <tr>
              <td>
                @if (editingId() === chord.id) {
                  <input
                    pInputText
                    [(ngModel)]="formName"
                    style="width: 100%"
                    (keyup.enter)="onFormSave()"
                  />
                } @else {
                  {{ chord.name }}
                }
              </td>
              <td style="text-align: right; white-space: nowrap">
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
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'library.chord.fingering.view' | translate"
                    (onClick)="viewDetail(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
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
              </td>
            </tr>
          </ng-template>

          <ng-template #emptymessage>
            <tr>
              <td colspan="2" style="text-align: center; padding: 24px">
                <p-message severity="info" [text]="'library.chord.empty' | translate" />
              </td>
            </tr>
          </ng-template>
        </p-table>

        <!-- Note navigator — outside p-table to avoid view encapsulation issues -->
        <div class="note-nav">
          @for (note of notes; track note) {
            <button
              type="button"
              class="note-btn"
              [class.note-btn--active]="selectedNote() === note"
              (click)="selectNote(note)"
              [attr.aria-label]="note"
              [attr.aria-pressed]="selectedNote() === note"
            >
              {{ note }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class LibraryChordsPageComponent implements OnInit {
  @ViewChild('dt') dt!: Table

  private readonly chordService = inject(ChordService)
  private readonly router = inject(Router)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly notes = NOTES
  readonly loading = signal(false)
  readonly selectedNote = signal<string | null>('A')
  showForm = false
  readonly editingId = signal<string | null>(null)

  chords = signal<Chord[]>([])
  formName = ''

  readonly filteredByNote = computed(() => {
    const note = this.selectedNote()
    if (!note) return this.chords()
    return this.chords().filter((c) => c.name.toLowerCase().startsWith(note.toLowerCase()))
  })

  async ngOnInit(): Promise<void> {
    await this.loadChords()
  }

  selectNote(note: string): void {
    this.selectedNote.set(this.selectedNote() === note ? null : note)
  }

  viewDetail(chord: Chord): void {
    void this.router.navigate(['/library/chords', chord.id])
  }

  showCreateForm(): void {
    this.editingId.set(null)
    this.formName = ''
    this.showForm = true
  }

  startEdit(chord: Chord): void {
    this.showForm = false
    this.editingId.set(chord.id)
    this.formName = chord.name
  }

  cancelForm(): void {
    this.showForm = false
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
