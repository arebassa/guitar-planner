import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-category-tree',
  standalone: true,
  imports: [TranslatePipe, CategoryTreeComponent],
  styles: [
    `
      .category-node {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        flex-wrap: wrap;
      }

      .category-name {
        font-weight: 600;
        color: var(--text);
        font-size: 14px;
        flex: 1;
        min-width: 0;
      }

      .children {
        border-left: 2px solid var(--border);
        padding-left: 16px;
        margin-top: 8px;
        width: 100%;
      }
    `,
  ],
  template: `
    @for (node of nodes; track node.id) {
      <div class="category-node">
        <span class="category-name">{{ node.name }}</span>
        <span class="badge badge-neutral">{{ 'category.type_' + node.type | translate }}</span>
        <button class="btn btn-danger btn-sm" (click)="archive.emit(node.id)">
          {{ 'category.archive' | translate }}
        </button>
        @if (node.children.length > 0) {
          <div class="children">
            <app-category-tree [nodes]="node.children" (archive)="archive.emit($event)" />
          </div>
        }
      </div>
    }
  `,
})
export class CategoryTreeComponent {
  @Input() nodes: CategoryTreeNode[] = []
  @Output() archive = new EventEmitter<string>()
}
