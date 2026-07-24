import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { TableModule } from 'primeng/table'
import { Tooltip } from 'primeng/tooltip'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-template-table',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, TableModule, Tooltip],
  styles: [
    `
      .template-table ::ng-deep .p-datatable-table {
        border-collapse: separate;
        border-spacing: 0 8px;
      }
      .template-table ::ng-deep .p-datatable-tbody > tr {
        background: var(--surface-card);
        cursor: pointer;
      }
      .template-table ::ng-deep .p-datatable-tbody > tr > td {
        border-top: 1px solid var(--surface-border);
        border-bottom: 1px solid var(--surface-border);
      }
      .template-table ::ng-deep .p-datatable-tbody > tr > td:first-child {
        border-left: 1px solid var(--surface-border);
        border-top-left-radius: var(--radius);
        border-bottom-left-radius: var(--radius);
      }
      .template-table ::ng-deep .p-datatable-tbody > tr > td:last-child {
        border-right: 1px solid var(--surface-border);
        border-top-right-radius: var(--radius);
        border-bottom-right-radius: var(--radius);
      }
      .template-table__actions {
        display: flex;
        gap: 4px;
      }
    `,
  ],
  template: `
    <p-table
      styleClass="template-table"
      [value]="templates"
      [tableStyle]="{ 'min-width': '40rem' }"
    >
      <ng-template #header>
        <tr>
          <th pSortableColumn="name">
            {{ 'template.col.name' | translate }}
            <p-sortIcon field="name" />
          </th>
          <th>{{ 'template.col.duration' | translate }}</th>
          <th>{{ 'template.col.blocks' | translate }}</th>
          <th>{{ 'template.col.state' | translate }}</th>
          <th>{{ 'template.col.actions' | translate }}</th>
        </tr>
      </ng-template>
      <ng-template #body let-t>
        <tr (click)="selected.emit(t)">
          <td style="font-weight:600">{{ t.name }}</td>
          <td>{{ t.totalDurationMinutes }} {{ 'template.minutes' | translate }}</td>
          <td>{{ t.blocks.length }}</td>
          <td>
            <p-tag
              [value]="
                (t.archived ? 'template.state.archived' : 'template.state.active') | translate
              "
              [severity]="t.archived ? 'secondary' : 'success'"
            />
          </td>
          <td>
            <div class="template-table__actions" (click)="$event.stopPropagation()">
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
          </td>
        </tr>
      </ng-template>
    </p-table>

    @if (templates.length === 0) {
      <div class="empty-state">
        <p>{{ emptyMessageKey | translate }}</p>
      </div>
    }
  `,
})
export class TemplateTableComponent {
  @Input() templates: PracticeTemplate[] = []
  @Input() emptyMessageKey = 'template.empty'
  @Output() selected = new EventEmitter<PracticeTemplate>()
  @Output() editRequested = new EventEmitter<PracticeTemplate>()
  @Output() duplicated = new EventEmitter<string>()
  @Output() archived = new EventEmitter<string>()
  @Output() deleted = new EventEmitter<string>()
}
