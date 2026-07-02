import { Component, input } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'

export interface ValidationItem {
  key: string
  fieldId?: string
}

@Component({
  selector: 'app-validation-summary',
  standalone: true,
  imports: [TranslatePipe, Message],
  styles: [
    `
      .val-list {
        margin: 0;
        padding-left: 18px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .val-btn {
        cursor: pointer;
        text-decoration: underline;
        background: none;
        border: none;
        padding: 0;
        font: inherit;
        color: inherit;
        text-align: left;
      }
      .val-btn:hover {
        opacity: 0.75;
      }
    `,
  ],
  template: `
    @if (visible() && items().length > 0) {
      <div style="display:block;margin-bottom:12px">
        <p-message severity="warn" styleClass="w-full">
          <ul class="val-list">
            @for (item of items(); track item.key) {
              <li>
                @if (item.fieldId) {
                  <button type="button" class="val-btn" (click)="focus(item.fieldId!)">
                    {{ item.key | translate }}
                  </button>
                } @else {
                  {{ item.key | translate }}
                }
              </li>
            }
          </ul>
        </p-message>
      </div>
    }
  `,
})
export class ValidationSummaryComponent {
  readonly items = input<ValidationItem[]>([])
  readonly visible = input<boolean>(true)

  focus(fieldId: string): void {
    document.getElementById(fieldId)?.focus()
  }
}
