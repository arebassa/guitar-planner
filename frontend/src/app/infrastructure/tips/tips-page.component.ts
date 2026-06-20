import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

@Component({
  selector: 'app-tips-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  styles: [
    `
      .tip-row {
        display: flex;
        align-items: flex-start;
        gap: 14px;
        padding: 14px 18px;
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
      }
      .tip-row-content {
        flex: 1;
        font-size: 14px;
        color: var(--text);
        line-height: 1.5;
      }
      .tip-row-meta {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 4px;
      }
      .tip-row-actions {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
      }
      .tips-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .form-card textarea {
        min-height: 80px;
        resize: vertical;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'tip.title' | translate }}</h1>
        <button class="btn btn-primary" (click)="showForm.set(!showForm())">
          {{ showForm() ? ('tip.cancel' | translate) : ('tip.add' | translate) }}
        </button>
      </div>

      @if (showForm()) {
        <div class="card form-card">
          <div class="field">
            <label>{{ 'tip.content' | translate }}</label>
            <textarea
              [(ngModel)]="draft.content"
              [placeholder]="'tip.content_placeholder' | translate"
            ></textarea>
          </div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <button class="btn btn-primary" (click)="save()" [disabled]="!draft.content.trim()">
              {{ 'tip.save' | translate }}
            </button>
            <button class="btn btn-ghost" (click)="cancelForm()">
              {{ 'tip.cancel' | translate }}
            </button>
          </div>
        </div>
      }

      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (tips().length === 0) {
        <div class="empty-state">
          <div style="font-size:36px">💡</div>
          <p>{{ 'tip.empty' | translate }}</p>
        </div>
      } @else {
        <div class="tips-list">
          @for (tip of tips(); track tip.id) {
            <div class="tip-row">
              @if (editingId() === tip.id) {
                <div style="flex:1">
                  <div class="field">
                    <textarea
                      [(ngModel)]="editContent"
                      style="min-height:70px;resize:vertical;width:100%"
                    ></textarea>
                  </div>
                  <div style="display:flex;gap:8px;margin-top:8px">
                    <button
                      class="btn btn-primary btn-sm"
                      (click)="saveEdit(tip.id)"
                      [disabled]="!editContent.trim()"
                    >
                      {{ 'tip.save' | translate }}
                    </button>
                    <button class="btn btn-ghost btn-sm" (click)="editingId.set(null)">
                      {{ 'tip.cancel' | translate }}
                    </button>
                  </div>
                </div>
              } @else {
                <div class="tip-row-content">
                  <div>{{ tip.content }}</div>
                  <div class="tip-row-meta">
                    {{ 'tip.shown' | translate }}: {{ tip.timesShown }}
                    @if (!tip.active) {
                      · <span class="badge badge-neutral">{{ 'tip.inactive' | translate }}</span>
                    }
                  </div>
                </div>
                <div class="tip-row-actions">
                  <button class="btn btn-ghost btn-sm" (click)="startEdit(tip)">
                    {{ 'tip.edit' | translate }}
                  </button>
                  <button
                    class="btn btn-ghost btn-sm"
                    (click)="toggleActive(tip)"
                    [title]="
                      tip.active ? ('tip.deactivate' | translate) : ('tip.activate' | translate)
                    "
                  >
                    {{ tip.active ? ('tip.deactivate' | translate) : ('tip.activate' | translate) }}
                  </button>
                  <button class="btn btn-danger btn-sm" (click)="remove(tip.id)">
                    {{ 'tip.delete' | translate }}
                  </button>
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class TipsPageComponent implements OnInit {
  private readonly svc = inject(TipService)

  protected readonly tips = signal<Tip[]>([])
  protected readonly loading = signal(true)
  protected readonly showForm = signal(false)
  protected readonly editingId = signal<string | null>(null)
  protected draft = { content: '' }
  protected editContent = ''

  async ngOnInit(): Promise<void> {
    await this.reload()
  }

  private async reload(): Promise<void> {
    this.loading.set(true)
    try {
      this.tips.set(await this.svc.getAll())
    } finally {
      this.loading.set(false)
    }
  }

  async save(): Promise<void> {
    if (!this.draft.content.trim()) return
    await this.svc.create({ content: this.draft.content.trim() })
    this.draft = { content: '' }
    this.showForm.set(false)
    await this.reload()
  }

  cancelForm(): void {
    this.draft = { content: '' }
    this.showForm.set(false)
  }

  startEdit(tip: Tip): void {
    this.editingId.set(tip.id)
    this.editContent = tip.content
  }

  async saveEdit(id: string): Promise<void> {
    if (!this.editContent.trim()) return
    await this.svc.update(id, { content: this.editContent.trim() })
    this.editingId.set(null)
    await this.reload()
  }

  async toggleActive(tip: Tip): Promise<void> {
    await this.svc.update(tip.id, { active: !tip.active })
    await this.reload()
  }

  async remove(id: string): Promise<void> {
    await this.svc.delete(id)
    await this.reload()
  }
}
