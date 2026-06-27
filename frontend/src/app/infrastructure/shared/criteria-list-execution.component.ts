import { Component, OnInit, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Checkbox } from 'primeng/checkbox'
import { Tag } from 'primeng/tag'

@Component({
  selector: 'app-criteria-list-execution',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Checkbox, Tag],
  styles: [
    `
      .criteria-list-execution {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .checklist-items {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .checklist-item {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        cursor: pointer;
        font-size: var(--text-base);
        color: var(--text-color);
        line-height: 1.4;
      }

      .checklist-item--done {
        cursor: default;
        opacity: 0.7;
      }

      .checklist-item__text {
        flex: 1;
      }

      .criteria-actions {
        display: flex;
        gap: 12px;
        justify-content: center;
      }

      .criteria-verdict {
        display: flex;
        align-items: center;
        gap: 12px;
        justify-content: center;
      }

      @media (max-width: 479px) {
        .criteria-actions {
          flex-direction: column;
        }

        .criteria-verdict {
          flex-direction: column;
        }

        .criteria-actions :deep(.p-button),
        .criteria-verdict :deep(.p-button) {
          width: 100%;
          justify-content: center;
        }
      }
    `,
  ],
  template: `
    <div class="criteria-list-execution">
      <div class="checklist-items">
        @for (item of items(); track i; let i = $index) {
          <label class="checklist-item" [class.checklist-item--done]="phase() === 'done'">
            <p-checkbox
              [ngModel]="checks()[i]"
              (ngModelChange)="setCheck(i, $event)"
              [binary]="true"
              [disabled]="phase() === 'done'"
            />
            <span class="checklist-item__text">{{ item }}</span>
          </label>
        }
      </div>

      @if (phase() === 'review') {
        <div class="criteria-actions">
          <p-button
            severity="danger"
            icon="pi pi-times"
            [label]="'execution.criterion.checklist.not_met' | translate"
            (onClick)="emitResult(false)"
          />
          <p-button
            severity="success"
            icon="pi pi-check"
            [label]="'execution.criterion.checklist.met' | translate"
            (onClick)="emitResult(true)"
          />
        </div>
      }

      @if (phase() === 'done') {
        <div class="criteria-verdict">
          @if (lastCriteriaMet()) {
            <p-tag [value]="'execution.criterion.checklist.met' | translate" severity="success" />
          } @else {
            <p-tag
              [value]="'execution.criterion.checklist.not_met' | translate"
              severity="danger"
            />
          }
          <p-button
            [text]="true"
            severity="secondary"
            [label]="'execution.criterion.checklist.change' | translate"
            (onClick)="resetReview()"
          />
        </div>
      }
    </div>
  `,
})
export class CriteriaListExecutionComponent implements OnInit {
  readonly items = input.required<string[]>()
  readonly result = output<{
    checklistResults: { text: string; met: boolean }[]
    criteriaMet: boolean
  }>()

  readonly checks = signal<boolean[]>([])
  readonly phase = signal<'review' | 'done'>('review')
  readonly lastCriteriaMet = signal<boolean | null>(null)

  ngOnInit(): void {
    this.checks.set(this.items().map(() => false))
  }

  setCheck(i: number, value: boolean): void {
    this.checks.update((arr) => {
      const next = [...arr]
      next[i] = value
      return next
    })
  }

  emitResult(met: boolean): void {
    const checklistResults = this.items().map((text, i) => ({ text, met: this.checks()[i] }))
    this.result.emit({ checklistResults, criteriaMet: met })
    this.lastCriteriaMet.set(met)
    this.phase.set('done')
  }

  resetReview(): void {
    this.phase.set('review')
  }
}
