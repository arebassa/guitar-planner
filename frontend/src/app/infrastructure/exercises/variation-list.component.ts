import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { Variation } from '../../domain/variation'

@Component({
  selector: 'app-variation-list',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    @if (variations.length === 0) {
      <p>{{ 'variation.empty' | translate }}</p>
    } @else {
      <ul>
        @for (v of variations; track v.id) {
          <li>
            <strong>{{ v.name }}</strong>
            <span> — {{ 'variation.difficulty' | translate }}: {{ v.resolvedDifficulty }}/5</span>
            @if (v.resolvedBpm) {
              <span>, {{ 'variation.bpm' | translate }}: {{ v.resolvedBpm }}</span>
            }
            @if (v.key) {
              <span>, {{ 'variation.key' | translate }}: {{ v.key }}</span>
            }
            @if (!v.archived) {
              <button (click)="archived.emit(v.id)">{{ 'variation.archive' | translate }}</button>
            } @else {
              <em> [{{ 'variation.archived' | translate }}]</em>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class VariationListComponent {
  @Input() variations: Variation[] = []
  @Output() archived = new EventEmitter<string>()
}
