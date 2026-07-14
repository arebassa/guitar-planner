import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { CriteriaListExecutionComponent } from './criteria-list-execution.component'
import { CriterionBpmTargetComponent } from './criterion-bpm-target.component'
import { CriterionConsecutiveComponent } from './criterion-consecutive.component'
import { CriterionCounterComponent } from './criterion-counter.component'
import { CriterionFreeComponent } from './criterion-free.component'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { ExecutionKeybindings } from '../../domain/user-settings'

@Component({
  selector: 'app-exercise-execution-shell',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Tooltip,
    CriteriaListExecutionComponent,
    CriterionBpmTargetComponent,
    CriterionConsecutiveComponent,
    CriterionCounterComponent,
    CriterionFreeComponent,
  ],
  styles: [
    `
      .exercise-shell {
        max-width: 960px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }

      .exercise-shell__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }

      .exercise-shell__header-left {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .exercise-shell__title {
        font-size: var(--text-xl);
        font-weight: 600;
        color: var(--text-color);
        margin: 0;
      }

      .exercise-shell__variation {
        font-size: var(--text-base);
        color: var(--primary-color);
        margin: 0;
      }

      .exercise-shell__meta {
        display: flex;
        gap: 16px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        flex-wrap: wrap;
        align-items: center;
      }

      .exercise-shell__type {
        font-weight: 600;
        color: var(--primary-color);
      }

      .exercise-shell__timer {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 2px;
        padding-top: 4px;
      }

      .exercise-shell__timer-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        line-height: 1;
      }

      .exercise-shell__timer-value {
        font-size: var(--text-base);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--text-color-secondary);
        transition: color 0.3s ease;
      }

      .exercise-shell__timer-value--expired {
        color: var(--warning-color);
      }

      .exercise-shell__instructions {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        color: var(--text-color);
        font-size: var(--text-sm);
      }

      .exercise-shell__criterion {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .exercise-shell__section-title {
        font-size: var(--text-lg);
        font-weight: 500;
        color: var(--text-color);
        margin: 0;
      }

      .exercise-shell__content,
      .exercise-shell__feedback {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .exercise-shell__actions {
        display: flex;
        gap: 12px;
        align-items: center;
        position: sticky;
        z-index: 5;
        bottom: 0;
        background: var(--surface-ground);
        padding: 12px 0;
      }

      @media (max-width: 767px) {
        .exercise-shell {
          max-width: none;
        }

        .exercise-shell__header {
          flex-direction: column;
        }

        .exercise-shell__timer {
          align-items: flex-start;
        }
      }
    `,
  ],
  template: `
    <section class="exercise-shell">
      <header class="exercise-shell__header">
        <div class="exercise-shell__header-left">
          <h2 class="exercise-shell__title">{{ title }}</h2>
          @if (variationName) {
            <p class="exercise-shell__variation">
              {{ 'execution.exercise.variation' | translate: { name: variationName } }}
            </p>
          }
          <div class="exercise-shell__meta">
            @if (exerciseType) {
              <span class="exercise-shell__type">
                {{ 'execution.exercise.type' | translate }}:
                {{ 'exercise.type_' + exerciseType | translate }}
              </span>
            }
            @if (difficulty !== null) {
              <span>
                {{ 'execution.exercise.difficulty' | translate: { value: difficulty } }}
              </span>
            }
            @if (bpm !== null) {
              <span>{{ 'execution.exercise.bpm' | translate: { value: bpm } }}</span>
            }
            @if (categoryName) {
              <span>{{ 'execution.exercise.category' | translate }}: {{ categoryName }}</span>
            }
          </div>
        </div>

        @if (timeRemaining) {
          <div class="exercise-shell__timer">
            <span class="exercise-shell__timer-label">
              {{ 'execution.exercise.time_remaining' | translate }}
            </span>
            <span
              class="exercise-shell__timer-value"
              [class.exercise-shell__timer-value--expired]="timerExpired"
            >
              {{ timeRemaining }}
            </span>
          </div>
        }
      </header>

      @if (instructionsHtml) {
        <section class="exercise-shell__instructions">
          <h3 class="exercise-shell__section-title">
            {{ 'execution.exercise.instructions' | translate }}
          </h3>
          <div [innerHTML]="instructionsHtml"></div>
        </section>
      }

      @if (successCriterion) {
        <section class="exercise-shell__criterion">
          <h3 class="exercise-shell__section-title">
            {{ 'execution.criterion.title' | translate }}
          </h3>
          @switch (successCriterion.type) {
            @case ('free') {
              <app-criterion-free
                [criterion]="successCriterion"
                (criteriaMetChange)="criteriaMetChange.emit($event)"
              />
            }
            @case ('bpm_target') {
              <app-criterion-bpm-target [criterion]="successCriterion" [actualBpm]="actualBpm" />
            }
            @case ('repetitions') {
              <app-criterion-counter
                [criterion]="successCriterion"
                [keybindings]="keybindings"
                (countChange)="repCountChange.emit($event)"
                (reachedChange)="criteriaMetChange.emit($event)"
              />
            }
            @case ('consecutive_repetitions') {
              <app-criterion-consecutive
                [criterion]="successCriterion"
                [keybindings]="keybindings"
                (countChange)="repCountChange.emit($event)"
                (reachedChange)="criteriaMetChange.emit($event)"
              />
            }
            @case ('checklist') {
              <app-criteria-list-execution
                [items]="successCriterion.items ?? []"
                (result)="checklistResult.emit($event)"
              />
            }
          }
        </section>
      }

      <main class="exercise-shell__content">
        <ng-content select="[exercise-content]" />
      </main>

      <section class="exercise-shell__feedback">
        <ng-content select="[exercise-feedback]" />
      </section>

      <footer class="exercise-shell__actions">
        @if (showDoneButton) {
          <p-button
            [label]="doneLabelKey | translate"
            [disabled]="doneDisabled"
            (onClick)="done.emit()"
          />
        }
        @if (showFinishButton) {
          <p-button [label]="'execution.action.finish' | translate" (onClick)="finish.emit()" />
        }
        @if (showPauseButton) {
          <p-button
            [text]="true"
            severity="secondary"
            [icon]="paused ? 'pi pi-play' : 'pi pi-pause'"
            [pTooltip]="(paused ? 'execution.action.resume' : 'execution.action.pause') | translate"
            tooltipPosition="bottom"
            (onClick)="pauseToggle.emit()"
          />
        }
        <p-button
          [text]="true"
          severity="secondary"
          [label]="skipLabelKey | translate"
          (onClick)="skip.emit()"
        />
      </footer>
    </section>
  `,
})
export class ExerciseExecutionShellComponent {
  @Input({ required: true }) title = ''
  @Input() variationName: string | null = null
  @Input() exerciseType: string | null = null
  @Input() difficulty: number | null = null
  @Input() bpm: number | null = null
  @Input() categoryName: string | null = null
  @Input() timeRemaining: string | null = null
  @Input() timerExpired = false
  @Input() instructionsHtml: string | null = null
  @Input() successCriterion: SuccessCriterionPayload | null = null
  @Input() actualBpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() showDoneButton = true
  @Input() doneDisabled = false
  @Input() doneLabelKey = 'execution.action.register'
  @Input() skipLabelKey = 'execution.action.skip'
  @Input() showFinishButton = false
  @Input() showPauseButton = false
  @Input() paused = false

  @Output() readonly done = new EventEmitter<void>()
  @Output() readonly skip = new EventEmitter<void>()
  @Output() readonly finish = new EventEmitter<void>()
  @Output() readonly pauseToggle = new EventEmitter<void>()
  @Output() readonly criteriaMetChange = new EventEmitter<boolean>()
  @Output() readonly repCountChange = new EventEmitter<number>()
  @Output() readonly checklistResult = new EventEmitter<{
    checklistResults: { text: string; met: boolean }[]
    criteriaMet: boolean
  }>()
}
