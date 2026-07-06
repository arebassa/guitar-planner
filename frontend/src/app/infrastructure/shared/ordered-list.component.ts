import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop'
import { Component, EventEmitter, Input, Output } from '@angular/core'

export interface OrderedListItem {
  id: string
  label: string
}

@Component({
  selector: 'app-ordered-list',
  standalone: true,
  imports: [DragDropModule],
  styles: [
    `
      .ordered-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .ordered-list__item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 8px;
        background: var(--surface-hover);
        border: 1px solid transparent;
        border-radius: 4px;
        transition: border-color 0.15s;
      }
      .ordered-list__item:hover {
        border-color: var(--surface-border);
      }
      .ordered-list__handle {
        cursor: grab;
        color: var(--text-color-secondary);
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }
      .ordered-list__handle:active {
        cursor: grabbing;
      }
      .ordered-list__label {
        flex: 1;
        font-size: 14px;
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cdk-drag-preview {
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 4px;
        padding: 4px 8px;
        display: flex;
        align-items: center;
        gap: 8px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      }
      .cdk-drag-placeholder {
        background: var(--surface-border);
        border-radius: 4px;
        opacity: 0.4;
      }
      .cdk-drag-animating {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
      .ordered-list.cdk-drop-list-dragging .ordered-list__item:not(.cdk-drag-placeholder) {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
    `,
  ],
  template: `
    <div
      class="ordered-list"
      cdkDropList
      [cdkDropListData]="items"
      (cdkDropListDropped)="dropped.emit($event)"
    >
      @for (item of items; track item.id) {
        <div cdkDrag class="ordered-list__item">
          <span class="ordered-list__handle" cdkDragHandle>
            <i class="pi pi-bars"></i>
          </span>
          <span class="ordered-list__label">{{ item.label }}</span>
        </div>
      }
    </div>
  `,
})
export class OrderedListComponent {
  @Input({ required: true }) items: OrderedListItem[] = []
  @Output() readonly dropped = new EventEmitter<CdkDragDrop<OrderedListItem[]>>()
}
