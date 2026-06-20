import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-category-tree',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, CategoryTreeComponent],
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
        <p-tag [value]="'category.type_' + node.type | translate" severity="secondary" />
        <p-button
          [label]="'category.edit_btn' | translate"
          size="small"
          severity="secondary"
          [outlined]="true"
          (onClick)="editRequested.emit(node)"
        />
        <p-button
          [label]="'category.archive' | translate"
          size="small"
          severity="danger"
          [outlined]="true"
          (onClick)="archive.emit(node.id)"
        />
        @if (node.children.length > 0) {
          <div class="children">
            <app-category-tree
              [nodes]="node.children"
              (archive)="archive.emit($event)"
              (editRequested)="editRequested.emit($event)"
            />
          </div>
        }
      </div>
    }
  `,
})
export class CategoryTreeComponent {
  @Input() nodes: CategoryTreeNode[] = []
  @Output() archive = new EventEmitter<string>()
  @Output() editRequested = new EventEmitter<CategoryTreeNode>()
}
