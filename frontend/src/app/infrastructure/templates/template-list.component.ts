import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [TranslatePipe, Button, Tag],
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
              <p-tag [value]="'template.archived' | translate" severity="secondary" />
            }
          </div>

          <div class="template-meta">
            <span>{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}</span>
            <span>·</span>
            <span>{{ t.blocks.length }} {{ 'template.blocks_count' | translate }}</span>
          </div>

          <div class="blocks-row">
            @for (b of t.blocks; track b.id) {
              <p-tag [value]="(b.mode === 'pinned' ? b.exerciseName : b.categoryName) ?? ''" />
            }
          </div>

          <div class="template-actions">
            <p-button
              [label]="'template.view' | translate"
              size="small"
              severity="secondary"
              [outlined]="true"
              (onClick)="selected.emit(t)"
            />
            @if (!t.archived) {
              <p-button
                [label]="'template.edit_btn' | translate"
                size="small"
                severity="secondary"
                [outlined]="true"
                (onClick)="editRequested.emit(t)"
              />
              <p-button
                [label]="'template.duplicate' | translate"
                size="small"
                severity="secondary"
                [outlined]="true"
                (onClick)="duplicated.emit(t.id)"
              />
              <p-button
                [label]="'template.archive' | translate"
                size="small"
                severity="danger"
                [outlined]="true"
                (onClick)="archived.emit(t.id)"
              />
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
  @Output() editRequested = new EventEmitter<PracticeTemplate>()
  @Output() duplicated = new EventEmitter<string>()
  @Output() archived = new EventEmitter<string>()
}
