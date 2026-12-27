import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { TemplateService } from '../../application/template.service'
import type { PracticeTemplate, BlockWarning } from '../../domain/template'

@Component({
  selector: 'app-template-detail',
  standalone: true,
  imports: [TranslatePipe, Button, Tag],
  styles: [
    `
      .detail-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 16px;
      }
      .detail-title {
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--text);
        margin: 0;
      }
      .prop-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        padding: 6px 0;
        border-bottom: 1px solid var(--border);
      }
      .prop-label {
        font-size: 0.78rem;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        min-width: 150px;
        flex-shrink: 0;
      }
      .prop-value {
        color: var(--text);
        font-size: 0.95rem;
      }
      .prop-value.mono {
        font-family: var(--font-mono);
      }
      .section-title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text);
        margin: 16px 0 8px 0;
      }
      .block-list {
        display: flex;
        flex-direction: column;
      }
      .block-item {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        padding: 10px 0;
        border-bottom: 1px solid var(--border);
      }
      .block-item:last-child {
        border-bottom: none;
      }
      .block-category {
        font-weight: 600;
        color: var(--text);
        flex: 1 1 auto;
      }
      .block-pct {
        font-family: var(--font-mono);
        font-size: 0.9rem;
        color: var(--text-secondary);
      }
      .warnings-section {
        margin-top: 16px;
        padding: 12px 14px;
        background: var(--danger-pale);
        border: 1px solid var(--danger);
        border-radius: var(--radius);
      }
      .warnings-title {
        font-size: 0.9rem;
        font-weight: 600;
        color: var(--danger);
        margin: 0 0 8px 0;
      }
      .warning-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;
        font-size: 0.88rem;
        color: var(--text);
      }
    `,
  ],
  template: `
    <div class="card">
      <div class="detail-header">
        <h3 class="detail-title">{{ template.name }}</h3>
        <p-button
          [label]="'template.close' | translate"
          severity="secondary"
          [outlined]="true"
          (onClick)="closed.emit()"
        />
      </div>

      @if (template.description) {
        <div class="prop-row">
          <span class="prop-label">{{ 'template.description' | translate }}</span>
          <span class="prop-value rich-text" [innerHTML]="template.description"></span>
        </div>
      }

      <div class="prop-row">
        <span class="prop-label">{{ 'template.total_duration' | translate }}</span>
        <span class="prop-value mono"
          >{{ template.totalDurationMinutes }} {{ 'template.minutes' | translate }}</span
        >
      </div>

      @if (template.restBetweenExercises) {
        <div class="prop-row">
          <span class="prop-label">{{ 'template.rest_duration' | translate }}</span>
          <span class="prop-value mono">{{ template.restDurationSeconds }}s</span>
        </div>
      }

      @if (template.longRestEveryNExercises) {
        <div class="prop-row">
          <span class="prop-label">{{ 'template.long_rest_every' | translate }}</span>
          <span class="prop-value mono"
            >{{ template.longRestEveryNExercises }} {{ 'template.exercises' | translate
            }}{{
              template.longRestDurationSeconds
                ? ' · ' + template.longRestDurationSeconds + ' s'
                : ''
            }}</span
          >
        </div>
      }

      @if (template.preStartCountdownSeconds > 0) {
        <div class="prop-row">
          <span class="prop-label">{{ 'template.pre_start_countdown' | translate }}</span>
          <span class="prop-value mono">{{ template.preStartCountdownSeconds }}s</span>
        </div>
      }

      <h4 class="section-title">{{ 'template.blocks' | translate }}</h4>

      <div class="block-list">
        @for (b of template.blocks; track b.id) {
          <div class="block-item">
            <span class="block-category"
              >{{ (b.mode === 'pinned' ? b.exerciseName : b.categoryName) ?? ''
              }}{{ b.variationName ? ' · ' + b.variationName : '' }}</span
            >
            <span class="block-pct">
              @if (b.durationMode === 'fixed') {
                {{ formatDuration(b.durationSeconds ?? 0) }}
              } @else {
                {{ b.durationPercent }}%
              }
            </span>
            @if (b.mode === 'pinned') {
              <p-tag severity="info" [value]="'template.block.mode.pinned' | translate" />
            } @else {
              <p-tag
                severity="secondary"
                [value]="
                  ('template.min' | translate) +
                  ' ' +
                  b.minExercises +
                  ' / ' +
                  ('template.max' | translate) +
                  ' ' +
                  b.maxExercises
                "
              />
              @if (b.inheritSubcategories) {
                <p-tag [value]="'template.inherit_subcategories' | translate" />
              }
            }
          </div>
        }
      </div>

      @if (warnings().length > 0) {
        <div class="warnings-section">
          <h4 class="warnings-title">{{ 'template.warnings' | translate }}</h4>
          @for (w of warnings(); track w.blockId) {
            <div class="warning-item">
              @if (w.kind === 'category') {
                <p-tag [value]="w.categoryName" severity="warn" />
                <span
                  >{{ w.eligibleCount }}/{{ w.minExercises }}
                  {{ 'template.eligible_exercises' | translate }}</span
                >
              } @else {
                <p-tag [value]="w.exerciseName" severity="warn" />
                <span>{{ 'template.warning.' + pinnedWarningKeys[w.reason] | translate }}</span>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class TemplateDetailComponent implements OnInit {
  @Input() template!: PracticeTemplate
  @Output() closed = new EventEmitter<void>()

  private readonly templateSvc = inject(TemplateService)

  warnings = signal<BlockWarning[]>([])
  readonly pinnedWarningKeys = {
    archived: 'pinned_archived',
    temporarily_blocked: 'pinned_blocked',
    variation_unavailable: 'pinned_variation_unavailable',
  } as const

  async ngOnInit(): Promise<void> {
    this.warnings.set(await this.templateSvc.getBlockWarnings(this.template.id))
  }

  formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
  }
}
