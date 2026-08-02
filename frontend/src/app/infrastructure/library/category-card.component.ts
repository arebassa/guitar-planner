import { Component, computed, input, output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-category-card',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, CategoryCardComponent],
  styles: [
    `
      .category-card {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        overflow: hidden;
      }

      .category-card.depth-1 {
        border-radius: var(--radius-sm);
        background: var(--surface-hover);
        border-color: var(--surface-border);
      }

      .category-card.depth-2plus {
        border-radius: var(--radius-sm);
        background: transparent;
        border-color: var(--surface-hover);
      }

      .category-card__row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        cursor: pointer;
        user-select: none;
        transition: background 0.1s;
      }

      .category-card__row:hover {
        background: var(--surface-hover);
      }

      .chevron {
        font-size: 12px;
        color: var(--text-color-secondary);
        flex-shrink: 0;
        width: 16px;
        text-align: center;
      }

      .invisible {
        visibility: hidden;
      }

      .category-name {
        flex: 1;
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .category-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }

      .exercise-count {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        white-space: nowrap;
      }

      .category-actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }

      .children-area {
        border-top: 1px solid var(--surface-border);
        padding: 8px 8px 8px 24px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      @media (max-width: 767px) {
        .exercise-count {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="category-card" [class.depth-1]="depth() === 1" [class.depth-2plus]="depth() >= 2">
      <div class="category-card__row" (click)="toggleExpand.emit(node().id)">
        <i
          class="chevron pi"
          [class.invisible]="node().children.length === 0"
          [class.pi-chevron-right]="!isExpanded()"
          [class.pi-chevron-down]="isExpanded()"
        ></i>
        <span class="category-name">{{ node().name }}</span>
        <div class="category-meta">
          <p-tag
            [value]="'category.type_' + node().type | translate"
            [severity]="
              node().type === 'exercise' ? 'info' : node().type === 'tip' ? 'success' : 'secondary'
            "
          />
          <span class="exercise-count">
            {{ node().exerciseCount }} {{ 'category.exercises_label' | translate }}
          </span>
        </div>
        <div class="category-actions" (click)="$event.stopPropagation()">
          <p-button
            [text]="true"
            icon="pi pi-pencil"
            [ariaLabel]="'action.edit' | translate"
            (onClick)="editRequested.emit(node().id)"
          />
          <p-button
            [text]="true"
            severity="danger"
            icon="pi pi-inbox"
            [ariaLabel]="'category.archive' | translate"
            (onClick)="archiveRequested.emit(node())"
          />
          <p-button
            [text]="true"
            severity="danger"
            icon="pi pi-trash"
            [ariaLabel]="'category.delete_btn' | translate"
            (onClick)="deleteRequested.emit(node())"
          />
        </div>
      </div>

      @if (isExpanded() && node().children.length > 0) {
        <div class="children-area">
          @for (child of node().children; track child.id) {
            <app-category-card
              [node]="child"
              [expanded]="expanded()"
              [depth]="depth() + 1"
              (toggleExpand)="toggleExpand.emit($event)"
              (editRequested)="editRequested.emit($event)"
              (archiveRequested)="archiveRequested.emit($event)"
              (deleteRequested)="deleteRequested.emit($event)"
            />
          }
        </div>
      }
    </div>
  `,
})
export class CategoryCardComponent {
  readonly node = input.required<CategoryTreeNode>()
  readonly expanded = input.required<Set<string>>()
  readonly depth = input<number>(0)

  readonly toggleExpand = output<string>()
  readonly editRequested = output<string>()
  readonly archiveRequested = output<CategoryTreeNode>()
  readonly deleteRequested = output<CategoryTreeNode>()

  readonly isExpanded = computed(() => this.expanded().has(this.node().id))
}
