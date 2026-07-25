import { Component, EventEmitter, Input, Output, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, Tooltip],
  styles: [
    `
      .template-stack {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .template-stack--grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 16px;
      }
      .template-stack--grid .card {
        display: flex;
        flex-direction: column;
        height: 100%;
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
      .blocks-toggle {
        margin-bottom: 12px;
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
        margin-top: auto;
      }
    `,
  ],
  template: `
    @if (templates.length === 0) {
      <div class="empty-state">
        <p>{{ emptyMessageKey | translate }}</p>
      </div>
    }

    <div class="template-stack" [class.template-stack--grid]="layout === 'grid'">
      @for (t of templates; track t.id) {
        <div class="card">
          <div class="template-header">
            <span class="template-name">{{ t.name }}</span>
            <p-tag
              [value]="
                (t.archived ? 'template.state.archived' : 'template.state.active') | translate
              "
              [severity]="t.archived ? 'secondary' : 'success'"
            />
          </div>

          <div class="template-meta">
            <span>{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}</span>
            <span>·</span>
            <span>{{ t.blocks.length }} {{ 'template.blocks_count' | translate }}</span>
          </div>

          <div class="blocks-toggle">
            <p-button
              [text]="true"
              size="small"
              severity="secondary"
              [icon]="isExpanded(t.id) ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
              [label]="
                (isExpanded(t.id) ? 'template.blocks_collapse' : 'template.blocks_expand')
                  | translate
              "
              (onClick)="toggleExpanded(t.id)"
            />
          </div>

          @if (isExpanded(t.id)) {
            <div class="blocks-row">
              @for (b of t.blocks; track b.id) {
                <p-tag [value]="(b.mode === 'pinned' ? b.exerciseName : b.categoryName) ?? ''" />
              }
            </div>
          }

          <div class="template-actions">
            <p-button
              [text]="true"
              icon="pi pi-eye"
              [ariaLabel]="'template.view' | translate"
              [pTooltip]="'template.view' | translate"
              tooltipPosition="top"
              (onClick)="selected.emit(t)"
            />
            @if (!t.archived) {
              <p-button
                [text]="true"
                icon="pi pi-pencil"
                [ariaLabel]="'template.edit_btn' | translate"
                [pTooltip]="'template.edit_btn' | translate"
                tooltipPosition="top"
                (onClick)="editRequested.emit(t)"
              />
              <p-button
                [text]="true"
                icon="pi pi-copy"
                [ariaLabel]="'template.duplicate' | translate"
                [pTooltip]="'template.duplicate' | translate"
                tooltipPosition="top"
                (onClick)="duplicated.emit(t.id)"
              />
              <p-button
                [text]="true"
                severity="danger"
                icon="pi pi-inbox"
                [ariaLabel]="'template.archive' | translate"
                [pTooltip]="'template.archive' | translate"
                tooltipPosition="top"
                (onClick)="archived.emit(t.id)"
              />
            }
            <p-button
              [text]="true"
              severity="danger"
              icon="pi pi-trash"
              [ariaLabel]="'template.delete_btn' | translate"
              [pTooltip]="'template.delete_btn' | translate"
              tooltipPosition="top"
              (onClick)="deleted.emit(t.id)"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class TemplateListComponent {
  @Input() templates: PracticeTemplate[] = []
  @Input() emptyMessageKey = 'template.empty'
  @Input() layout: 'stack' | 'grid' = 'stack'
  @Output() selected = new EventEmitter<PracticeTemplate>()
  @Output() editRequested = new EventEmitter<PracticeTemplate>()
  @Output() duplicated = new EventEmitter<string>()
  @Output() archived = new EventEmitter<string>()
  @Output() deleted = new EventEmitter<string>()

  private readonly expandedIds = signal<ReadonlySet<string>>(new Set())

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id)
  }

  toggleExpanded(id: string): void {
    this.expandedIds.update((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
}
