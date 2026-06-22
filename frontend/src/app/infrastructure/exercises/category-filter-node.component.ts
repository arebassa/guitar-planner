import { Component, computed, input, output } from '@angular/core'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-category-filter-node',
  standalone: true,
  imports: [CategoryFilterNodeComponent],
  styles: [
    `
      .filter-node__row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 8px;
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: background 0.1s;
      }

      .filter-node__row:hover {
        background: var(--surface-hover);
      }

      .filter-node__row.selected {
        background: var(--primary-color);
        color: var(--primary-color-text);
      }

      .filter-node__row.selected .node-name {
        color: var(--primary-color-text);
      }

      .filter-node__row.selected .node-chevron {
        color: var(--primary-color-text);
      }

      .node-chevron {
        font-size: 11px;
        color: var(--text-color-secondary);
        flex-shrink: 0;
        width: 14px;
        text-align: center;
      }

      .invisible {
        visibility: hidden;
      }

      .node-name {
        font-size: var(--text-sm);
        color: var(--text-color);
        flex: 1;
      }

      .filter-children {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
    `,
  ],
  template: `
    <div class="filter-node">
      <div
        class="filter-node__row"
        [class.selected]="isSelected()"
        [style.padding-left.px]="depth() * 16"
        (click)="onRowClick()"
      >
        <i
          class="pi node-chevron"
          [class.invisible]="node().children.length === 0"
          [class.pi-chevron-right]="!isExpanded()"
          [class.pi-chevron-down]="isExpanded()"
          (click)="onChevronClick($event)"
        ></i>
        <span class="node-name">{{ node().name }}</span>
      </div>

      @if (isExpanded() && node().children.length > 0) {
        <div class="filter-children">
          @for (child of node().children; track child.id) {
            <app-category-filter-node
              [node]="child"
              [expanded]="expanded()"
              [selectedId]="selectedId()"
              [depth]="depth() + 1"
              (toggleExpand)="toggleExpand.emit($event)"
              (selectCategory)="selectCategory.emit($event)"
            />
          }
        </div>
      }
    </div>
  `,
})
export class CategoryFilterNodeComponent {
  readonly node = input.required<CategoryTreeNode>()
  readonly expanded = input.required<Set<string>>()
  readonly selectedId = input<string | null>(null)
  readonly depth = input<number>(0)

  readonly toggleExpand = output<string>()
  readonly selectCategory = output<string | null>()

  readonly isExpanded = computed(() => this.expanded().has(this.node().id))
  readonly isSelected = computed(() => this.selectedId() === this.node().id)

  onRowClick(): void {
    if (this.isSelected()) {
      this.selectCategory.emit(null)
    } else {
      this.selectCategory.emit(this.node().id)
    }
  }

  onChevronClick(event: Event): void {
    event.stopPropagation()
    this.toggleExpand.emit(this.node().id)
  }
}
