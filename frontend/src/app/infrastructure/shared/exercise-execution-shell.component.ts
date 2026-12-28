import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { CriteriaListExecutionComponent } from './criteria-list-execution.component'
import { CriterionBpmTargetComponent } from './criterion-bpm-target.component'
import { CriterionConsecutiveComponent } from './criterion-consecutive.component'
import { CriterionCounterComponent } from './criterion-counter.component'
import { CriterionFreeComponent } from './criterion-free.component'
import { MetronomeWidgetComponent } from './metronome-widget.component'
import type { SuccessCriterionPayload } from '../../domain/practice'
import type { ExecutionKeybindings } from '../../domain/user-settings'
import type { MetronomePreset } from '../../domain/metronome-preset'

@Component({
  selector: 'app-exercise-execution-shell',
  standalone: true,
  imports: [
    TranslatePipe,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    Button,
    Tooltip,
    CriteriaListExecutionComponent,
    CriterionBpmTargetComponent,
    CriterionConsecutiveComponent,
    CriterionCounterComponent,
    CriterionFreeComponent,
    MetronomeWidgetComponent,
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

      .exercise-shell--maximized {
        max-width: none;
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

      .exercise-shell__criterion-row {
        display: flex;
        gap: 16px;
        align-items: stretch;
      }

      .exercise-shell__criterion-row .exercise-shell__criterion {
        flex: 1;
        min-width: 0;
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

      .exercise-shell__mini-widgets {
        position: fixed;
        bottom: 76px;
        right: 16px;
        z-index: 200;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
        opacity: 1;
        transition: opacity 0.2s ease;
      }

      .exercise-shell__mini-timer {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        width: 102px;
        padding: 6px 12px;
        border-radius: 999px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        font-size: var(--text-base);
        font-variant-numeric: tabular-nums;
        color: var(--text-color);
      }

      .exercise-shell__mini-timer i {
        font-size: 14px;
        color: var(--text-color-secondary);
      }

      .exercise-shell__mini-timer--expired,
      .exercise-shell__mini-timer--expired i {
        color: var(--warning-color);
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

        .exercise-shell__mini-widgets {
          bottom: 88px;
          right: 12px;
        }

        .exercise-shell__criterion-row {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <section class="exercise-shell" [class.exercise-shell--maximized]="maximized">
      @if (!maximized) {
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
      }

      @if (!maximized && instructionsHtml) {
        <p-accordion [value]="instructionsExpandedByDefault ? 'instructions' : null">
          <p-accordion-panel value="instructions">
            <p-accordion-header>{{
              'execution.exercise.instructions' | translate
            }}</p-accordion-header>
            <p-accordion-content>
              <div class="rich-text" [innerHTML]="instructionsHtml"></div>
            </p-accordion-content>
          </p-accordion-panel>
        </p-accordion>
      }

      <!-- A checklist is hidden rather than removed while maximized, so ticks survive (#641). -->
      @if (successCriterion && (!maximized || successCriterion.type === 'checklist')) {
        <div class="exercise-shell__criterion-row" [style.display]="maximized ? 'none' : null">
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
                  [current]="repCount"
                  [keybindings]="keybindings"
                  (countChange)="repCountChange.emit($event)"
                  (reachedChange)="criteriaMetChange.emit($event)"
                />
              }
              @case ('consecutive_repetitions') {
                <app-criterion-consecutive
                  [criterion]="successCriterion"
                  [current]="repCount"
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

          @if (!maximized && hasMetronome()) {
            <app-metronome-widget
              [preset]="metronomePreset!"
              [bpm]="bpm!"
              [started]="metronomeRunning"
              [paused]="paused"
            />
          }
        </div>
      }

      <main class="exercise-shell__content">
        <ng-content select="[exercise-content]" />
      </main>

      <section class="exercise-shell__feedback">
        <ng-content select="[exercise-feedback]" />
      </section>

      <footer class="exercise-shell__actions">
        @if (!started) {
          <p-button [label]="'execution.action.start' | translate" (onClick)="start.emit()" />
        } @else {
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
              [pTooltip]="
                (paused ? 'execution.action.resume' : 'execution.action.pause') | translate
              "
              tooltipPosition="bottom"
              (onClick)="pauseToggle.emit()"
            />
          }
        }
        @if (showSkipButton) {
          <p-button
            [text]="true"
            severity="secondary"
            [label]="skipLabelKey | translate"
            (onClick)="skip.emit()"
          />
        }
      </footer>

      @if (maximized) {
        <div class="exercise-shell__mini-widgets">
          @if (timeRemaining) {
            <div
              class="exercise-shell__mini-timer"
              [class.exercise-shell__mini-timer--expired]="timerExpired"
            >
              <i class="pi pi-clock"></i>
              <span>{{ timeRemaining }}</span>
            </div>
          }

          @if (hasCompactCriterion()) {
            @switch (successCriterion!.type) {
              @case ('repetitions') {
                <app-criterion-counter
                  [criterion]="successCriterion!"
                  [current]="repCount"
                  [keybindings]="keybindings"
                  [compact]="true"
                  (countChange)="repCountChange.emit($event)"
                  (reachedChange)="criteriaMetChange.emit($event)"
                />
              }
              @case ('consecutive_repetitions') {
                <app-criterion-consecutive
                  [criterion]="successCriterion!"
                  [current]="repCount"
                  [keybindings]="keybindings"
                  [compact]="true"
                  (countChange)="repCountChange.emit($event)"
                  (reachedChange)="criteriaMetChange.emit($event)"
                />
              }
            }
          }

          @if (hasMetronome()) {
            <app-metronome-widget
              [preset]="metronomePreset!"
              [bpm]="bpm!"
              [started]="metronomeRunning"
              [paused]="paused"
              [compact]="true"
            />
          }
        </div>
      }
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
  /** Instructions Gate (issue #500, ADR-0068) — `false` once the gate has
   *  been shown+confirmed for the current exercise, collapsing this block
   *  instead of repeating the identical text immediately after the gate
   *  screen. Defaults to `true` so existing callers that don't wire this up
   *  keep today's always-expanded behavior. */
  @Input() instructionsExpandedByDefault = true
  @Input() successCriterion: SuccessCriterionPayload | null = null
  @Input() metronomePreset: MetronomePreset | null = null
  /** Drives the metronome widget's own `started` input — deliberately
   *  separate from the shell's own `started` (below), which also gates the
   *  footer's Empezar/Registrar button visibility and must stay `true`
   *  through the post-Terminar rating phase. Defaults to `true` so callers
   *  that don't wire this (or don't use metronomePreset at all) see no
   *  behavior change. The page sets this to `false` once Terminar fires,
   *  stopping the click immediately instead of only at the next exercise's
   *  Empezar gate. */
  @Input() metronomeRunning = true
  @Input() actualBpm: number | null = null
  @Input() repCount = 0
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() showDoneButton = true
  @Input() doneDisabled = false
  @Input() doneLabelKey = 'execution.action.register'
  @Input() skipLabelKey = 'execution.action.skip'
  /** ADR-0067 — a Quick Practice's page sets this to `false`: with only one
   *  exercise and Terminar always leading to a rating, a separate "give up
   *  without rating" action doesn't add anything worth the extra button.
   *  Defaults to `true` so existing (Template-based) callers are unaffected. */
  @Input() showSkipButton = true
  @Input() showFinishButton = false
  @Input() showPauseButton = false
  @Input() paused = false
  @Input() maximized = false
  /** Unified Exercise Start (issue #386, ADR-0049) — while `false`, only a
   *  single "Empezar" button shows (plus Saltar); Terminar/Pausar are hidden
   *  until the student presses it. Defaults to `true` so existing callers
   *  that don't wire this up keep today's immediate-controls behavior. */
  @Input() started = true

  @Output() readonly start = new EventEmitter<void>()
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

  /** Only these two Success Criterion types get a compact floating widget
   *  while maximized — `free`/`bpm_target` are informational-only (useful
   *  before starting, not during), and `checklist` items can be arbitrarily
   *  long text, so no mini form makes sense for it.
   *
   *  Plain method, not computed() — `successCriterion` is a classic
   *  @Input() property, not a signal, so computed() would never see it
   *  change after the first read (same reasoning as
   *  CriterionProgressRingComponent's current/goal getters). Standard
   *  change detection re-evaluates this on every CD cycle instead. */
  hasCompactCriterion(): boolean {
    const t = this.successCriterion?.type
    return t === 'repetitions' || t === 'consecutive_repetitions'
  }

  /** Plain method, not computed() — bpm/metronomePreset are classic @Input()
   *  properties, not signals, same reasoning as hasCompactCriterion() above. */
  hasMetronome(): boolean {
    return this.bpm !== null && this.metronomePreset !== null
  }
}
