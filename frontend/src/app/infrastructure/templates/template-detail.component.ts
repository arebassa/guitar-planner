import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TemplateService } from '../../application/template.service'
import type { PracticeTemplate, BlockWarning } from '../../domain/template'

@Component({
  selector: 'app-template-detail',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <div>
      <h3>{{ template.name }}</h3>
      @if (template.description) {
        <p>{{ template.description }}</p>
      }
      <p>
        {{ 'template.total_duration' | translate }}: {{ template.totalDurationMinutes }}
        {{ 'template.minutes' | translate }}
      </p>
      @if (template.restBetweenExercises) {
        <p>{{ 'template.rest_duration' | translate }}: {{ template.restDurationSeconds }}s</p>
      }
      @if (template.longRestEveryNExercises) {
        <p>
          {{ 'template.long_rest_every' | translate }}: {{ template.longRestEveryNExercises }}
          {{ 'template.exercises' | translate }}
        </p>
      }

      <h4>{{ 'template.blocks' | translate }}</h4>
      @for (b of template.blocks; track b.id) {
        <div class="block-row">
          <strong>{{ b.categoryName }}</strong>
          — {{ b.durationPercent }}% — {{ 'template.min' | translate }} {{ b.minExercises }},
          {{ 'template.max' | translate }} {{ b.maxExercises }}
          @if (b.inheritSubcategories) {
            <span> ({{ 'template.inherit_subcategories' | translate }})</span>
          }
        </div>
      }

      @if (warnings().length > 0) {
        <div class="warnings">
          <h4>{{ 'template.warnings' | translate }}</h4>
          @for (w of warnings(); track w.blockId) {
            <p class="warning">
              {{ w.categoryName }}: {{ w.eligibleCount }}/{{ w.minExercises }}
              {{ 'template.eligible_exercises' | translate }}
            </p>
          }
        </div>
      }

      <button (click)="closed.emit()">{{ 'template.close' | translate }}</button>
    </div>
  `,
})
export class TemplateDetailComponent implements OnInit {
  @Input() template!: PracticeTemplate
  @Output() closed = new EventEmitter<void>()

  private readonly templateSvc = inject(TemplateService)

  warnings = signal<BlockWarning[]>([])

  async ngOnInit(): Promise<void> {
    this.warnings.set(await this.templateSvc.getBlockWarnings(this.template.id))
  }
}
