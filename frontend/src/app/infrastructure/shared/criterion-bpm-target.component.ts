import { Component, Input } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { SuccessCriterionPayload } from '../../domain/practice'

@Component({
  selector: 'app-criterion-bpm-target',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .criterion-bpm__label {
        font-size: var(--text-base);
        font-weight: 600;
        color: var(--text-color);
        margin-bottom: 8px;
      }
      .criterion-bpm__result {
        font-size: var(--text-sm);
        font-weight: 600;
        margin-top: 6px;
      }
      .criterion-bpm__result--met {
        color: var(--success-color);
      }
      .criterion-bpm__result--not-met {
        color: var(--danger-color);
      }
    `,
  ],
  template: `
    <p class="criterion-bpm__label">
      {{ 'execution.criterion.bpm_target.label' | translate: { bpm: criterion.bpm } }}
    </p>
    @if (actualBpm !== null) {
      <p
        class="criterion-bpm__result"
        [class.criterion-bpm__result--met]="actualBpm! >= criterion.bpm!"
        [class.criterion-bpm__result--not-met]="actualBpm! < criterion.bpm!"
      >
        @if (actualBpm! >= criterion.bpm!) {
          {{ 'execution.criterion.bpm_target.met' | translate }}
        } @else {
          {{ 'execution.criterion.bpm_target.not_met' | translate }}
        }
      </p>
    }
  `,
})
export class CriterionBpmTargetComponent {
  @Input({ required: true }) criterion!: SuccessCriterionPayload
  @Input() actualBpm: number | null = null
}
