import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .template-stack {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .template-header {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }

      .template-name {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text);
        flex: 1 1 auto;
      }

      .template-meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }

      .meta-item {
        font-size: 0.85rem;
        color: var(--text-secondary);
      }

      .blocks-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
      }

      .template-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
    `,
  ],
  template: `
    @if (templates.length === 0) {
      <div class="empty-state">
        <p>{{ 'template.empty' | translate }}</p>
      </div>
    }

    <div class="template-stack">
      @for (t of templates; track t.id) {
        <div class="card">
          <div class="template-header">
            <span class="template-name">{{ t.name }}</span>
            @if (t.archived) {
              <span class="badge badge-neutral">{{ 'template.archived' | translate }}</span>
            }
          </div>

          <div class="template-meta">
            <span class="meta-item"
              >{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}</span
            >
            <span class="meta-item">·</span>
            <span class="meta-item"
              >{{ t.blocks.length }} {{ 'template.blocks_count' | translate }}</span
            >
          </div>

          <div class="blocks-row">
            @for (b of t.blocks; track b.id) {
              <span class="badge badge-primary">{{ b.categoryName }}</span>
            }
          </div>

          <div class="template-actions">
            <button class="btn btn-secondary btn-sm" (click)="selected.emit(t)">
              {{ 'template.view' | translate }}
            </button>
            @if (!t.archived) {
              <button class="btn btn-ghost btn-sm" (click)="duplicated.emit(t.id)">
                {{ 'template.duplicate' | translate }}
              </button>
              <button class="btn btn-danger btn-sm" (click)="archived.emit(t.id)">
                {{ 'template.archive' | translate }}
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class TemplateListComponent {
  @Input() templates: PracticeTemplate[] = []
  @Output() selected = new EventEmitter<PracticeTemplate>()
  @Output() duplicated = new EventEmitter<string>()
  @Output() archived = new EventEmitter<string>()
}
