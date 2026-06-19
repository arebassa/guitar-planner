import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-category-tree',
  standalone: true,
  imports: [TranslatePipe, CategoryTreeComponent],
  template: `
    @for (node of nodes; track node.id) {
      <div class="category-node">
        <span>{{ node.name }}</span>
        <span class="type-badge">{{ 'category.type_' + node.type | translate }}</span>
        <button (click)="archive.emit(node.id)">{{ 'category.archive' | translate }}</button>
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
