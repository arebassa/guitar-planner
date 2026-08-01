import { Component, Input, OnDestroy, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { ButtonModule } from 'primeng/button'
import { AttachmentService } from '../../application/attachment.service'
import type { ExerciseAttachment } from '../../domain/exercise-attachment'

interface DisplayAttachment {
  id: string
  filename: string
  mimeType: string
  size: number
  url: string
}

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'])

@Component({
  selector: 'app-exercise-attachment-panel',
  standalone: true,
  imports: [TranslatePipe, ButtonModule],
  styles: [
    `
      .attachment-panel {
        margin-top: 16px;
      }

      .attachment-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }

      .attachment-title {
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0;
      }

      .attachment-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .attachment-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--surface);
      }

      .attachment-preview {
        width: 48px;
        height: 48px;
        object-fit: cover;
        border-radius: 4px;
        flex-shrink: 0;
      }

      .attachment-icon {
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--primary-pale);
        border-radius: 4px;
        flex-shrink: 0;
        font-size: 1.4rem;
        color: var(--primary-dark);
      }

      .attachment-info {
        flex: 1;
        min-width: 0;
      }

      .attachment-name {
        font-size: 0.9rem;
        font-weight: 500;
        color: var(--text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .attachment-meta {
        font-size: 0.78rem;
        color: var(--text-muted);
        margin-top: 2px;
      }

      .empty-msg {
        font-size: 0.88rem;
        color: var(--text-muted);
        font-style: italic;
      }

      .upload-input {
        display: none;
      }

      .error-msg {
        font-size: 0.85rem;
        color: var(--danger-color);
        margin-top: 6px;
      }
    `,
  ],
  template: `
    <div class="attachment-panel">
      <div class="attachment-header">
        <h4 class="attachment-title">{{ 'attachment.title' | translate }}</h4>
        @if (!readOnly) {
          <p-button
            [label]="'attachment.upload' | translate"
            severity="secondary"
            size="small"
            [loading]="uploading()"
            (click)="fileInput.click()"
          />
          <input
            #fileInput
            type="file"
            class="upload-input"
            accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml,application/pdf"
            (change)="onFileSelected($event)"
          />
        }
      </div>

      @if (error()) {
        <div class="error-msg">{{ error() }}</div>
      }

      <div class="attachment-list">
        @if (attachments().length === 0) {
          <span class="empty-msg">{{ 'attachment.empty' | translate }}</span>
        }
        @for (attachment of attachments(); track attachment.id) {
          <div class="attachment-item">
            @if (isImage(attachment.mimeType)) {
              <img [src]="attachment.url" [alt]="attachment.filename" class="attachment-preview" />
            } @else {
              <div class="attachment-icon">📄</div>
            }
            <div class="attachment-info">
              <div class="attachment-name">
                <a [href]="attachment.url" target="_blank" rel="noopener">{{
                  attachment.filename
                }}</a>
              </div>
              <div class="attachment-meta">{{ formatSize(attachment.size) }}</div>
            </div>
            @if (!readOnly) {
              <p-button
                icon="pi pi-trash"
                severity="danger"
                [text]="true"
                size="small"
                (click)="onDelete(attachment)"
              />
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class ExerciseAttachmentPanelComponent implements OnInit, OnDestroy {
  @Input() exerciseId: string | null = null
  /** `exercise-detail`'s own `readOnly` cascades here (Quick Practice,
   *  ADR-0067) — hides the upload button and each attachment's delete
   *  button. Existing attachments stay visible/clickable: viewing a
   *  reference image or PDF isn't a change. Defaults to `false` so the
   *  existing exercise form / detail consumers are unaffected. */
  @Input() readOnly = false

  private readonly svc = inject(AttachmentService)

  attachments = signal<DisplayAttachment[]>([])
  uploading = signal(false)
  error = signal<string | null>(null)

  private readonly _stagedFiles: File[] = []
  private readonly _blobUrls: string[] = []

  async ngOnInit(): Promise<void> {
    if (this.exerciseId) await this.load()
  }

  ngOnDestroy(): void {
    for (const url of this._blobUrls) URL.revokeObjectURL(url)
  }

  async onFileSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    this.error.set(null)

    if (!this.exerciseId) {
      const blobUrl = URL.createObjectURL(file)
      this._blobUrls.push(blobUrl)
      this._stagedFiles.push(file)
      this.attachments.update((list) => [
        ...list,
        {
          id: `staged-${Date.now()}`,
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          url: blobUrl,
        },
      ])
    } else {
      this.uploading.set(true)
      try {
        const attachment = await this.svc.upload(this.exerciseId, file)
        this.attachments.update((list) => [...list, attachment])
      } catch {
        this.error.set('attachment.upload_error')
      } finally {
        this.uploading.set(false)
      }
    }
    ;(event.target as HTMLInputElement).value = ''
  }

  async onDelete(attachment: DisplayAttachment): Promise<void> {
    this.error.set(null)
    if (!this.exerciseId) {
      const idx = this._stagedFiles.findIndex((_, i) => this._blobUrls[i] === attachment.url)
      if (idx !== -1) {
        URL.revokeObjectURL(this._blobUrls[idx])
        this._blobUrls.splice(idx, 1)
        this._stagedFiles.splice(idx, 1)
      }
      this.attachments.update((list) => list.filter((a) => a.id !== attachment.id))
    } else {
      try {
        await this.svc.delete(this.exerciseId, attachment.id)
        this.attachments.update((list) => list.filter((a) => a.id !== attachment.id))
      } catch {
        this.error.set('attachment.delete_error')
      }
    }
  }

  getStagedFiles(): File[] {
    return [...this._stagedFiles]
  }

  isImage(mimeType: string): boolean {
    return IMAGE_TYPES.has(mimeType)
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  private async load(): Promise<void> {
    try {
      const items = await this.svc.getAll(this.exerciseId!)
      this.attachments.set(items)
    } catch {
      this.error.set('attachment.load_error')
    }
  }
}
