import { CdkDropList, DragDropModule } from '@angular/cdk/drag-drop'
import { Component, EventEmitter, Input, Output } from '@angular/core'

export interface OrderedChipItem<T = unknown> {
  id: string
  label: string
  data: T
}

@Component({
  selector: 'app-ordered-chip-list',
  standalone: true,
  imports: [DragDropModule],
  styles: [
    `
      .ordered-chip-list {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 12px;
        background: color-mix(in srgb, var(--primary-color) 5%, var(--surface-card));
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        border-radius: 6px;
        min-height: 44px;
      }
      .ordered-chip-list__chip {
        display: flex;
        align-items: stretch;
        background: color-mix(in srgb, var(--primary-color) 10%, var(--surface-card));
        border: 1px solid var(--primary-color);
        border-radius: 20px;
        overflow: hidden;
      }
      .ordered-chip-list__handle {
        display: flex;
        align-items: center;
        padding: 5px 6px 5px 12px;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary-color);
        cursor: grab;
        user-select: none;
      }
      .ordered-chip-list__handle:active {
        cursor: grabbing;
      }
      .ordered-chip-list__remove {
        width: 26px;
        border: none;
        border-left: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        background: transparent;
        color: var(--primary-color);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        opacity: 0.65;
        transition:
          background 0.15s,
          opacity 0.15s;
        flex-shrink: 0;
      }
      .ordered-chip-list__remove:hover {
        opacity: 1;
        background: color-mix(in srgb, var(--primary-color) 20%, transparent);
      }
      .ordered-chip-list__preview {
        padding: 5px 12px;
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 20px;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary-color);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
      }
    `,
  ],
  template: `
    <div
      class="ordered-chip-list"
      cdkDropList
      cdkDropListSortingDisabled
      [cdkDropListConnectedTo]="connectedTo"
      [cdkDropListData]="items"
      [cdkDropListEnterPredicate]="rejectDrops"
    >
      @for (item of items; track item.id) {
        <div cdkDrag [cdkDragData]="item.data" class="ordered-chip-list__chip">
          <span cdkDragHandle class="ordered-chip-list__handle">
            {{ item.label }}
          </span>
          <button
            type="button"
            class="ordered-chip-list__remove"
            (click)="remove.emit(item)"
            [attr.aria-label]="removeAriaLabel"
          >
            <i class="pi pi-times" style="font-size: 9px"></i>
          </button>
          <ng-template cdkDragPreview>
            <div class="ordered-chip-list__preview">{{ item.label }}</div>
          </ng-template>
        </div>
      }
    </div>
  `,
})
export class OrderedChipListComponent<T = unknown> {
  @Input({ required: true }) items: OrderedChipItem<T>[] = []
  // CDK drop-list references are invariant in their data type, but this component
  // only needs the reference to connect drag targets.
  @Input() connectedTo: Array<CdkDropList<any> | string> = []
  @Input() removeAriaLabel = ''
  @Output() readonly remove = new EventEmitter<OrderedChipItem<T>>()

  readonly rejectDrops = () => false
}
