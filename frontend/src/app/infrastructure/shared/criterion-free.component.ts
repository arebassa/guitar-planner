import { Component, Input, Output, EventEmitter, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Checkbox } from 'primeng/checkbox'
import type { SuccessCriterionPayload } from '../../domain/practice'

@Component({
  selector: 'app-criterion-free',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Checkbox],
  styles: [
    `
      .criterion-free__content {
        font-size: var(--text-sm);
        color: var(--text-color);
        margin-bottom: 12px;
        line-height: 1.6;
      }
      .criterion-free__check {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        user-select: none;
      }
    `,
  ],
  template: `
    @if (criterion.content) {
      <div class="criterion-free__content rich-text" [innerHTML]="criterion.content"></div>
    }
    <label class="criterion-free__check">
      <p-checkbox
        [ngModel]="met()"
        (ngModelChange)="onToggle($event)"
        [binary]="true"
        inputId="criterion-free-check"
      />
      <span>{{ 'execution.criterion.free.met' | translate }}</span>
    </label>
  `,
})
export class CriterionFreeComponent {
  @Input({ required: true }) criterion!: SuccessCriterionPayload
  @Output() criteriaMetChange = new EventEmitter<boolean>()

  protected readonly met = signal(false)

  protected onToggle(value: boolean): void {
    this.met.set(value)
    this.criteriaMetChange.emit(value)
  }
}
