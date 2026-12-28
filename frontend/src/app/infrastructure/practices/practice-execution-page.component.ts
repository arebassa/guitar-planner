import { AnswerRecorderService } from '../../application/answer-recorder.service'
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  effect,
  untracked,
  viewChild,
  ViewContainerRef,
  type ComponentRef,
  ChangeDetectorRef,
} from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import type { Subscription } from 'rxjs'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { ProgressBar } from 'primeng/progressbar'
import { Button } from 'primeng/button'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { Dialog } from 'primeng/dialog'
import { InputNumber } from 'primeng/inputnumber'
import { Tooltip } from 'primeng/tooltip'
import { PracticeService } from '../../application/practice.service'
import { BookReferenceService } from '../../application/book-reference.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { TemplateService } from '../../application/template.service'
import {
  DEFAULT_GUITAR_PRO_DISPLAY,
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
  type InstructionsGatePreference,
} from '../../domain/user-settings'
import type { Practice, PlannedExercise } from '../../domain/practice'
import type { MetronomePreset } from '../../domain/metronome-preset'
import type { BookReference } from '../../domain/book-reference'
import { ActiveTimeStopwatch } from './active-time-stopwatch'
import { clearExerciseTime, loadExerciseTime, saveExerciseTime } from './exercise-time-store'
import { PracticeExecutionOrchestrator } from './practice-execution-orchestrator'
import { ExerciseExecutionShellComponent } from '../shared/exercise-execution-shell.component'
import { RichTextEditorComponent } from '../shared/rich-text-editor.component'
import { StartCountdownOverlayComponent } from '../shared/start-countdown-overlay.component'
import { InstructionsGateOverlayComponent } from '../shared/instructions-gate-overlay.component'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import { isShortcutBlocked } from '../shared/shortcut'

const IS_TOUCH = typeof window !== 'undefined' && 'ontouchstart' in window

@Component({
  selector: 'app-practice-execution-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    ProgressBar,
    Button,
    Skeleton,
    Message,
    Dialog,
    InputNumber,
    Tooltip,
    ExerciseExecutionShellComponent,
    RichTextEditorComponent,
    StartCountdownOverlayComponent,
    InstructionsGateOverlayComponent,
  ],
  styles: [
    `
      .execution-page {
        display: flex;
        flex-direction: column;
        height: 100vh;
        overflow: hidden;
        background: var(--surface-ground);
      }

      .execution-header {
        position: sticky;
        top: 0;
        z-index: 100;
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 24px;
        height: 64px;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }

      .execution-header__progress {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .progress-text {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }

      .execution-header__timer {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 100px;
      }

      .timer-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        line-height: 1;
        margin-bottom: 2px;
      }

      .timer {
        font-size: var(--text-2xl);
        font-weight: 700;
        color: var(--text-color);
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.05em;
      }

      .execution-header__actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .paused-banner {
        background: color-mix(in srgb, var(--warning-color) 20%, transparent);
        color: var(--warning-color);
        padding: 8px 24px;
        text-align: center;
        font-size: var(--text-sm);
        font-weight: 600;
        flex-shrink: 0;
      }

      .execution-content {
        flex: 1;
        overflow-y: auto;
        padding: 24px;
        padding-bottom: 48px;
      }

      .execution-content[inert] {
        opacity: 0.5;
      }

      .recovery {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-bottom: 16px;
      }

      .rest-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        max-width: 400px;
        margin: 48px auto;
        padding: 48px 24px;
      }

      .rest-ring {
        position: relative;
        width: 120px;
        height: 120px;
      }

      .rest-ring__svg {
        width: 120px;
        height: 120px;
        transform: rotate(-90deg);
      }

      .rest-ring__track {
        fill: none;
        stroke: var(--surface-border);
        stroke-width: 8;
      }

      .rest-ring__fill {
        fill: none;
        stroke: var(--primary-color);
        stroke-width: 8;
        stroke-linecap: round;
        stroke-dasharray: 339.3;
        transition:
          stroke-dashoffset 1s linear,
          stroke 0.3s ease;
      }

      .rest-ring__fill--warning {
        stroke: var(--warning-color);
      }

      .rest-ring__number {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: var(--text-2xl);
        font-weight: 700;
        color: var(--text-color);
        font-variant-numeric: tabular-nums;
      }

      .rest-title {
        font-size: var(--text-xl);
        font-weight: 600;
        color: var(--text-color);
        margin: 0;
      }

      .rest-next {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
        text-align: center;
      }

      .exercise-card__type-content {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
      }

      .exercise-card__criterion {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .exercise-instructions {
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

      .exercise-card__books {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .book-ref-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .book-ref-icon {
        flex-shrink: 0;
      }
      .book-ref-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .exercise-card__form {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .form-label {
        display: block;
        font-size: var(--text-sm);
        font-weight: 500;
        color: var(--text-color-secondary);
        margin-bottom: 6px;
      }

      .form-rating-row {
        display: flex;
        align-items: flex-start;
        gap: 24px;
        flex-wrap: wrap;
      }

      .form-rating {
        display: flex;
        flex-direction: column;
      }

      .form-bpm {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex-shrink: 0;
      }

      .star-row {
        display: flex;
        gap: 8px;
      }

      .star-btn {
        background: none;
        border: none;
        font-size: 28px;
        cursor: pointer;
        color: var(--surface-border);
        transition: color 0.15s ease;
        padding: 4px;
        line-height: 1;
      }

      .star-btn--active {
        color: var(--primary-color);
      }

      .star-btn:hover {
        color: var(--primary-color);
      }

      .rating-label {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin-top: 6px;
        font-style: italic;
      }

      .rating-required {
        font-size: var(--text-sm);
        color: var(--danger-color);
        margin-top: 4px;
      }

      .form-field {
        display: flex;
        flex-direction: column;
      }

      .all-done {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 24px;
        padding: 64px 24px;
      }

      .all-done__message {
        font-size: var(--text-xl);
        color: var(--text-color);
        font-weight: 500;
        margin: 0;
      }

      .bottom-panel {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: var(--surface-card);
        border-top: 1px solid var(--surface-border);
        transition: height 0.25s ease;
        height: 48px;
        overflow: hidden;
        z-index: 50;
      }

      .bottom-panel--expanded {
        height: 60vh;
      }

      .bottom-panel__handle {
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 16px;
        cursor: pointer;
        user-select: none;
      }

      .bottom-panel__summary {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .bottom-panel__content {
        overflow-y: auto;
        max-height: calc(60vh - 48px);
        padding: 8px 0;
      }

      .pe-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        font-size: var(--text-sm);
      }

      .pe-row__name {
        flex: 1;
        color: var(--text-color);
      }

      .pe-row__state {
        color: var(--text-color-secondary);
        font-size: var(--text-xs);
      }

      .pe-row__rating {
        color: var(--primary-color);
      }

      .pe-row--pending {
        opacity: 1;
      }

      .pe-row--performed {
        opacity: 0.6;
      }

      .pe-row--skipped {
        opacity: 0.4;
      }

      .pe-row--not-performed {
        opacity: 0.4;
      }

      .execution-skeleton {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }

      .execution-skeleton__header {
        height: 64px;
        background: var(--surface-card);
        border-radius: 8px;
      }

      .execution-skeleton__card {
        max-width: 960px;
        margin: 0 auto;
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
        background: var(--surface-card);
        border-radius: 8px;
      }

      .execution-error {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 64px 24px;
      }

      .finish-dialog__body {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .maximize-toggle-floating {
        position: fixed;
        top: 16px;
        right: 16px;
        z-index: 200;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        color: var(--text-color);
        cursor: pointer;
        opacity: 1;
        transition: opacity 0.2s ease;
      }

      @media (max-width: 767px) {
        .execution-header {
          padding: 8px 16px;
          /* The actions wrap to a second row, which has to take its own room. */
          height: auto;
          min-height: 56px;
          flex-wrap: wrap;
          gap: 8px;
        }

        .execution-content {
          padding: 16px;
          padding-bottom: 48px;
        }

        .timer {
          font-size: var(--text-xl);
        }

        .exercise-card {
          max-width: 100%;
        }

        .bottom-panel--expanded {
          height: 80vh;
        }

        .bottom-panel__content {
          max-height: calc(80vh - 48px);
        }

        .maximize-toggle-floating {
          top: 12px;
          right: 12px;
        }
      }
    `,
  ],
  template: `
    @if (loading()) {
      <div class="execution-skeleton">
        <div class="execution-skeleton__header"></div>
        <div class="execution-skeleton__card">
          <p-skeleton height="32px" width="60%" />
          <p-skeleton height="20px" width="40%" />
          <p-skeleton height="120px" />
          <p-skeleton height="48px" />
        </div>
      </div>
    } @else if (error()) {
      <div class="execution-error">
        <p-message severity="error" [text]="'execution.loading.error' | translate" />
        <p-button
          [text]="true"
          [label]="'execution.loading.error_action' | translate"
          (onClick)="router.navigate(['/practices'])"
        />
      </div>
    } @else if (gate()) {
      <div class="execution-error" data-testid="execution-gate">
        <p-message severity="info" [text]="'execution.gate.' + gate() | translate" />
        @if (startError()) {
          <p-message severity="error" [text]="'execution.gate.start_error' | translate" />
        }
        @if (gate() === 'pending') {
          <p-button
            icon="pi pi-play"
            [label]="'execution.gate.start' | translate"
            [loading]="starting()"
            (onClick)="startSession()"
          />
        } @else if (gate() === 'other_active') {
          <p-button [label]="'execution.gate.go_to_active' | translate" (onClick)="openActive()" />
        } @else {
          <p-button
            [label]="'execution.gate.history' | translate"
            (onClick)="router.navigate(['/history'])"
          />
        }
        @if (gate() !== 'finished') {
          <p-button
            [text]="true"
            [label]="'execution.gate.calendar' | translate"
            (onClick)="router.navigate(['/calendar'])"
          />
        }
      </div>
    } @else if (practice()) {
      <div class="execution-page">
        @if (!maximized()) {
          <div class="execution-header">
            <div class="execution-header__progress">
              <p-progressbar [value]="progressPercent()" [showValue]="false" />
              <span class="progress-text">
                {{ 'execution.progress' | translate: { done: doneCount(), total: totalCount() } }}
              </span>
            </div>

            <div class="execution-header__timer">
              <span class="timer-label">{{ 'execution.elapsed_label' | translate }}</span>
              <span class="timer">{{ formattedElapsed() }}</span>
            </div>

            <div class="execution-header__actions">
              @if (practice()!.state === 'in_progress') {
                <p-button
                  [outlined]="true"
                  [label]="'execution.pause' | translate"
                  icon="pi pi-pause"
                  (onClick)="pause()"
                />
              } @else if (practice()!.state === 'paused') {
                <p-button
                  [outlined]="true"
                  [label]="'execution.resume' | translate"
                  icon="pi pi-play"
                  (onClick)="resume()"
                />
              }
              @if (!isQuickPractice()) {
                <p-button
                  severity="secondary"
                  [label]="'execution.finish' | translate"
                  icon="pi pi-stop"
                  (onClick)="showFinishDialog.set(true)"
                />
              }
              @if (canMaximize()) {
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-window-maximize"
                  [ariaLabel]="'execution.maximize.enter' | translate"
                  [pTooltip]="'execution.maximize.enter' | translate"
                  tooltipPosition="bottom"
                  (onClick)="toggleMaximized()"
                />
              }
            </div>
          </div>
        }

        @if (practice()!.state === 'paused') {
          <div class="paused-banner">
            {{ 'execution.paused_banner' | translate }}
          </div>
        }

        <div class="execution-content" [attr.inert]="sessionPaused() ? '' : null">
          @if (recoveredSeconds() !== null && restCountdown() === 0) {
            <div class="recovery" data-testid="recovery-notice">
              <p-message
                severity="info"
                [text]="
                  'execution.recovery.notice'
                    | translate: { time: orchestratorTime(recoveredSeconds()!) }
                "
              />
              <p-button
                [text]="true"
                [label]="'execution.recovery.reset' | translate"
                (onClick)="discardRecovered()"
              />
            </div>
          }
          @if (restCountdown() > 0) {
            <div class="rest-card">
              <div class="rest-ring">
                <svg class="rest-ring__svg" viewBox="0 0 120 120">
                  <circle class="rest-ring__track" cx="60" cy="60" r="54" />
                  <circle
                    class="rest-ring__fill"
                    cx="60"
                    cy="60"
                    r="54"
                    [style.stroke-dashoffset]="ringDashOffset()"
                    [class.rest-ring__fill--warning]="restCountdown() <= 5"
                  />
                </svg>
                <span class="rest-ring__number">{{ restCountdown() }}</span>
              </div>
              <h2 class="rest-title">{{ 'execution.rest.title' | translate }}</h2>
              @if (currentExercise()) {
                <p class="rest-next">
                  {{
                    'execution.rest.next'
                      | translate: { name: currentExercise()!.snapshotExerciseName }
                  }}
                </p>
              }
              <p-button
                [text]="true"
                [label]="'execution.rest.skip' | translate"
                (onClick)="skipRest()"
              />
            </div>
          } @else if (currentExercise()) {
            <app-exercise-execution-shell
              [title]="currentExercise()!.snapshotExerciseName"
              [variationName]="currentExercise()!.snapshotVariationName"
              [exerciseType]="currentExercise()!.snapshotExerciseType"
              [difficulty]="currentExercise()!.snapshotDifficulty"
              [bpm]="currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm"
              [categoryName]="currentExercise()!.snapshotCategoryName"
              [timeRemaining]="exerciseCountdownFormatted()"
              [timerExpired]="exerciseTimerExpired()"
              [instructionsHtml]="currentExerciseInstructions()"
              [instructionsExpandedByDefault]="!instructionsGateAcknowledged()"
              [successCriterion]="currentExercise()!.snapshotSuccessCriteria"
              [metronomePreset]="metronomePreset()"
              [metronomeRunning]="metronomeRunning()"
              [actualBpm]="actualBpm()"
              [repCount]="repCount()"
              [keybindings]="keybindings()"
              [showDoneButton]="!hasDynamicExecutionComponent() || dynamicExecutionCompleted()"
              [showFinishButton]="hasDynamicExecutionComponent() && !dynamicExecutionCompleted()"
              [showSkipButton]="!isQuickPractice()"
              [showPauseButton]="showPauseExecutionButton()"
              [paused]="executionPaused()"
              [maximized]="maximized()"
              [started]="exerciseStarted()"
              (criteriaMetChange)="criteriaMet.set($event)"
              (repCountChange)="repCount.set($event)"
              (checklistResult)="onChecklistResult($event)"
              (done)="onDoneClicked()"
              (skip)="skipExercise()"
              (finish)="onFinishExecution()"
              (pauseToggle)="onPauseToggleExecution()"
              (start)="onStartClicked()"
            >
              <ng-container ngProjectAs="[exercise-content]">
                @if (hasDynamicExecutionComponent()) {
                  @if (!dynamicExecutionCompleted()) {
                    <ng-container #dynamicExecutionHost></ng-container>
                  } @else {
                    <div class="exercise-card__form">
                      <div class="form-rating-row">
                        <div class="form-rating">
                          <label class="form-label">{{
                            'execution.form.rating' | translate
                          }}</label>
                          <div class="star-row">
                            @for (star of [1, 2, 3, 4, 5]; track star) {
                              <button
                                class="star-btn"
                                [class.star-btn--active]="rating() >= star"
                                [attr.aria-label]="star.toString()"
                                (click)="rating.set(star); showRatingRequired.set(false)"
                              >
                                ★
                              </button>
                            }
                          </div>
                          @if (rating() > 0) {
                            <span class="rating-label">
                              {{ 'execution.form.rating_labels.' + rating() | translate }}
                            </span>
                          }
                          @if (showRatingRequired()) {
                            <span class="rating-required">{{
                              'execution.form.rating_required' | translate
                            }}</span>
                          }
                        </div>

                        @if (
                          currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm
                        ) {
                          <div class="form-bpm">
                            <label class="form-label">{{
                              'execution.form.actual_bpm' | translate
                            }}</label>
                            <p-inputnumber
                              [(ngModel)]="actualBpmValue"
                              [showButtons]="true"
                              buttonLayout="stacked"
                              [step]="5"
                              [min]="20"
                              [max]="400"
                              suffix=" bpm"
                            />
                          </div>
                        }
                      </div>

                      <div class="form-field">
                        <label class="form-label">{{ 'execution.form.notes' | translate }}</label>
                        <app-rich-text-editor [(ngModel)]="execNotesValue" height="200px" />
                      </div>
                    </div>

                    @if (currentBookRefs().length > 0) {
                      <div class="exercise-card__books">
                        @for (ref of currentBookRefs(); track ref.id) {
                          <div class="book-ref-row">
                            <span class="book-ref-icon">📖</span>
                            <span class="book-ref-text">
                              {{ ref.bookTitle }}{{ ref.pages ? ' — p. ' + ref.pages : '' }}
                            </span>
                          </div>
                        }
                      </div>
                    }

                    @if (execError()) {
                      <p class="rating-required">{{ execError() }}</p>
                    }
                  }
                } @else {
                  @if (currentBookRefs().length > 0) {
                    <div class="exercise-card__books">
                      @for (ref of currentBookRefs(); track ref.id) {
                        <div class="book-ref-row">
                          <span class="book-ref-icon">📖</span>
                          <span class="book-ref-text">
                            {{ ref.bookTitle }}{{ ref.pages ? ' — p. ' + ref.pages : '' }}
                          </span>
                        </div>
                      }
                    </div>
                  }

                  <div class="exercise-card__form">
                    <div class="form-rating-row">
                      <div class="form-rating">
                        <label class="form-label">{{ 'execution.form.rating' | translate }}</label>
                        <div class="star-row">
                          @for (star of [1, 2, 3, 4, 5]; track star) {
                            <button
                              class="star-btn"
                              [class.star-btn--active]="rating() >= star"
                              [attr.aria-label]="star.toString()"
                              (click)="rating.set(star); showRatingRequired.set(false)"
                            >
                              ★
                            </button>
                          }
                        </div>
                        @if (rating() > 0) {
                          <span class="rating-label">
                            {{ 'execution.form.rating_labels.' + rating() | translate }}
                          </span>
                        }
                        @if (showRatingRequired()) {
                          <span class="rating-required">{{
                            'execution.form.rating_required' | translate
                          }}</span>
                        }
                      </div>

                      @if (
                        currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm
                      ) {
                        <div class="form-bpm">
                          <label class="form-label">{{
                            'execution.form.actual_bpm' | translate
                          }}</label>
                          <p-inputnumber
                            [(ngModel)]="actualBpmValue"
                            [showButtons]="true"
                            buttonLayout="stacked"
                            [step]="5"
                            [min]="20"
                            [max]="400"
                            suffix=" bpm"
                          />
                        </div>
                      }
                    </div>

                    <div class="form-field">
                      <label class="form-label">{{ 'execution.form.notes' | translate }}</label>
                      <app-rich-text-editor [(ngModel)]="execNotesValue" height="200px" />
                    </div>
                  </div>

                  @if (execError()) {
                    <p class="rating-required">{{ execError() }}</p>
                  }
                }
              </ng-container>
            </app-exercise-execution-shell>
          } @else {
            <div class="all-done">
              <p class="all-done__message">{{ 'execution.all_done.message' | translate }}</p>
              @if (!isQuickPractice()) {
                <p-button
                  [label]="'execution.all_done.action' | translate"
                  (onClick)="showFinishDialog.set(true)"
                />
              }
            </div>
          }
        </div>

        @if (!maximized()) {
          <div class="bottom-panel" [class.bottom-panel--expanded]="bottomPanelExpanded()">
            <div class="bottom-panel__handle" (click)="bottomPanelExpanded.update((v) => !v)">
              <span class="bottom-panel__summary">
                {{ doneCount() }}/{{ totalCount() }}
                @if (currentExercise()) {
                  · {{ currentExercise()!.snapshotExerciseName }}
                }
              </span>
              <i
                class="pi"
                [class.pi-chevron-up]="bottomPanelExpanded()"
                [class.pi-chevron-down]="!bottomPanelExpanded()"
              ></i>
            </div>
            @if (bottomPanelExpanded()) {
              <div class="bottom-panel__content">
                @for (pe of practice()!.plannedExercises; track pe.id) {
                  <div
                    class="pe-row"
                    [class.pe-row--pending]="pe.state === 'pending'"
                    [class.pe-row--performed]="pe.state === 'performed'"
                    [class.pe-row--skipped]="pe.state === 'skipped'"
                    [class.pe-row--not-performed]="pe.state === 'not_performed'"
                  >
                    <span class="pe-row__name">{{ pe.snapshotExerciseName }}</span>
                    <span class="pe-row__state">{{
                      'execution.list.state.' + pe.state | translate
                    }}</span>
                    @if (pe.execution) {
                      <span class="pe-row__rating">★{{ pe.execution.rating }}</span>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }

        @if (maximized()) {
          <button
            type="button"
            class="maximize-toggle-floating"
            [attr.aria-label]="'execution.maximize.exit' | translate"
            [pTooltip]="'execution.maximize.exit' | translate"
            tooltipPosition="left"
            (click)="toggleMaximized()"
          >
            <i class="pi pi-window-minimize"></i>
          </button>
        }

        @if (preStartCountdownActive()) {
          <app-start-countdown-overlay
            [remaining]="preStartCountdownRemaining()"
            [total]="preStartCountdownTotal()"
            (skip)="skipPreStartCountdown()"
          />
        }

        @if (instructionsGateActive()) {
          <app-instructions-gate-overlay
            [exerciseName]="currentExercise()!.snapshotExerciseName"
            [instructionsHtml]="currentExerciseInstructions()"
            (confirmed)="onInstructionsGateConfirmed()"
            (skip)="onInstructionsGateSkip()"
          />
        }

        <p-dialog
          [visible]="showFinishDialog()"
          (visibleChange)="showFinishDialog.set($event)"
          [header]="'execution.finish_dialog.title' | translate"
          [modal]="true"
          [style]="{ width: '760px', maxWidth: 'calc(100vw - 32px)' }"
        >
          <div class="finish-dialog__body">
            @if (pendingCount() > 0) {
              <p-message
                severity="warn"
                [text]="
                  'execution.finish_dialog.pending_warning' | translate: { count: pendingCount() }
                "
              />
            }

            <div class="form-field">
              <label class="form-label">{{
                'execution.finish_dialog.overall_rating' | translate
              }}</label>
              <div class="star-row">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <button
                    class="star-btn"
                    [class.star-btn--active]="overallRating() >= star"
                    (click)="overallRating.set(star)"
                  >
                    ★
                  </button>
                }
              </div>
            </div>

            <div class="form-field">
              <label class="form-label">{{ 'execution.finish_dialog.notes' | translate }}</label>
              <app-rich-text-editor [(ngModel)]="overallNotesValue" height="160px" />
            </div>
          </div>

          <ng-template #footer>
            <p-button
              [text]="true"
              severity="secondary"
              [label]="'execution.finish_dialog.cancel' | translate"
              (onClick)="showFinishDialog.set(false)"
            />
            <p-button
              [label]="'execution.finish_dialog.confirm' | translate"
              (onClick)="completePractice()"
            />
          </ng-template>
        </p-dialog>
      </div>
    }
  `,
})
export class PracticeExecutionPageComponent implements OnInit, OnDestroy {
  protected readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly practiceSvc = inject(PracticeService)
  private readonly answerRecorder = inject(AnswerRecorderService)
  private readonly bookRefSvc = inject(BookReferenceService)
  private readonly settingsSvc = inject(UserSettingsService)
  private readonly metronomePresetSvc = inject(MetronomePresetService)
  private readonly templateSvc = inject(TemplateService)
  private readonly cdr = inject(ChangeDetectorRef)
  private readonly exerciseTypeRegistry = inject(ExerciseTypeRegistryService)
  private readonly orchestrator = new PracticeExecutionOrchestrator()

  constructor() {
    // Create/destroy the registry-resolved execution component as the active
    // exercise changes. Runs for any type that has an `executionComponent` on
    // its plugin — no per-type knowledge here. See ADR-0042.
    effect(() => {
      const pe = this.currentExercise()
      const host = this.dynamicExecutionHost()
      if (!pe || !pe.snapshotExerciseType || !host) {
        this.destroyDynamicComponent()
        return
      }
      const executionComponent = this.exerciseTypeRegistry.resolve(
        pe.snapshotExerciseType,
      )?.executionComponent
      if (!executionComponent) {
        this.destroyDynamicComponent()
        return
      }
      if (this.dynamicComponentExerciseId === pe.id) return

      this.destroyDynamicComponent()
      this.dynamicExecutionCompleted.set(false)
      this.executionPaused.set(false)
      this.pausedByStudent = false
      this.dynamicComponentExerciseId = pe.id
      const ref = host.createComponent(executionComponent)
      ref.setInput('payload', pe.snapshotPayload ?? {})
      ref.setInput('bpm', pe.snapshotVariationBpm ?? pe.snapshotBpm ?? null)
      ref.setInput('keybindings', this.keybindings())
      ref.setInput('guitarProDisplay', this.guitarProDisplay())
      ref.setInput('maximized', this.maximized())
      this.dynamicComponentSub = ref.instance.completed.subscribe(() => {
        this.stopwatch.stop()
        this.dynamicExecutionCompleted.set(true)
        this.saveTime()
      })
      this.dynamicComponentSub.add(
        ref.instance.sessionEnded?.subscribe(() => this.stopwatch.stop()),
      )
      const practiceId = this.practice()!.id
      this.dynamicComponentSub.add(
        ref.instance.answered?.subscribe((answer) =>
          this.answerRecorder.record(practiceId, pe.id, answer),
        ),
      )
      this.dynamicDisplayPrefsSub =
        ref.instance.guitarProDisplayChange?.subscribe((partial) =>
          this.onGuitarProDisplayChange(partial),
        ) ?? null
      this.dynamicComponentRef.set(ref)

      // Quick Practice (ADR-0067): the duration dialog's own "Empezar" was
      // already the moment of intent to start — a second "Empezar" click
      // here would be pure friction for a session that's just one exercise.
      // Auto-start the instant the dynamic component exists (still shows
      // the Pre-Start Countdown overlay first if one was configured).
      if (
        this.isQuickPractice() &&
        !this.hasAutoStartedQuickPractice &&
        untracked(() => this.recoveredSeconds()) === null
      ) {
        this.hasAutoStartedQuickPractice = true
        this.onStartClicked()
      }
    })

    // Maximized Execution Mode is scoped to a single exercise (issue #373) —
    // reset it whenever the current exercise actually advances. Tracks the
    // exercise id, not object identity: practice() gets a new object
    // reference on every pause/resume/register/skip for the *same* pending
    // exercise, which would otherwise reset this on every such refresh.
    effect(() => {
      const id = this.currentExercise()?.id ?? null
      if (id !== this.lastMaximizedResetExerciseId) {
        this.lastMaximizedResetExerciseId = id
        this.maximized.set(false)
        this.exerciseStarted.set(id !== null && id === this.ratingRecoveredFor)
        this.stopPreStartCountdown()
      }
    })

    // Maximized Execution Mode auto-restore (issue #377): exiting is automatic
    // and silent the instant it stops making sense — when the rating form
    // appears after Terminar, or when a Rest interval begins. Doesn't touch
    // `lastMaximizedResetExerciseId` above; that effect already resets on the
    // *next* exercise, this one only reacts while the current one is active.
    effect(() => {
      const shouldRestore = this.dynamicExecutionCompleted() || this.restCountdown() > 0
      if (shouldRestore && this.maximized()) {
        this.maximized.set(false)
      }
    })

    // Metrónomo (ADR-0063/ADR-0064, issue #454): resolves to the current
    // PlannedExercise snapshot's own preset (Variation override falling back
    // to the Exercise's own), then to the user's default preset (issue
    // #453), matching the exact resolution chain the backend already uses
    // for resolvedMetronomePresetId — never null in practice, since ADR-0064
    // guarantees a seeded default. Only re-fetches when the resolved id
    // actually changes, not on every practice() refresh (pause/resume/
    // register/skip all produce a new object for the *same* current
    // exercise).
    effect(() => {
      const pe = this.currentExercise()
      const resolvedId = pe
        ? (pe.snapshotVariationMetronomePresetId ??
          pe.snapshotMetronomePresetId ??
          this.defaultMetronomePresetId())
        : null
      if (resolvedId === this.lastResolvedMetronomePresetId) return
      this.lastResolvedMetronomePresetId = resolvedId
      if (!resolvedId) {
        this.metronomePreset.set(null)
        return
      }
      this.metronomePresetSvc
        .getById(resolvedId)
        .then((preset) => this.metronomePreset.set(preset))
        .catch(() => this.metronomePreset.set(null))
    })

    // Maximized Fretboard Sizing (issue #375) — the toggle can flip while the
    // same exercise stays current (no new component gets created), so the
    // creation effect's one-time setInput above isn't enough on its own; this
    // re-pushes the live value into whatever is currently mounted. Re-runs
    // whenever either maximized() changes (user toggles) or
    // dynamicComponentRef() changes (a new exercise's component was just
    // created, already covered above but harmless to set again).
    effect(() => {
      this.dynamicComponentRef()?.setInput('maximized', this.maximized())
    })

    // ADR-0080: tell the running exercise its prescribed time is over.
    effect(() => {
      if (!this.exerciseTimerExpired() || !this.exerciseStarted()) return
      const instance = this.dynamicComponentRef()?.instance
      untracked(() => instance?.timeExpired?.())
    })
  }

  private destroyDynamicComponent(): void {
    // Before unsubscribing, so that an open question is still recorded.
    this.dynamicComponentRef()?.instance.closeOpenQuestion?.()
    this.dynamicComponentSub?.unsubscribe()
    this.dynamicComponentSub = null
    this.dynamicDisplayPrefsSub?.unsubscribe()
    this.dynamicDisplayPrefsSub = null
    this.dynamicComponentRef()?.destroy()
    this.dynamicComponentRef.set(null)
    this.dynamicComponentExerciseId = null
  }

  private async onGuitarProDisplayChange(
    partial: Partial<GuitarProDisplayPreferences>,
  ): Promise<void> {
    this.guitarProDisplay.set({ ...this.guitarProDisplay(), ...partial })
    try {
      await this.settingsSvc.updateGuitarProDisplay(partial)
    } catch {
      // best-effort persistence; the in-session value above still applies
    }
  }

  /** Called by the shared shell's "Terminar" button — no per-type knowledge here. */
  onFinishExecution(): void {
    if (this.sessionPaused()) return
    this.dynamicComponentRef()?.instance.finish()
  }

  /** Called by the shared shell's pause/resume button. */
  onPauseToggleExecution(): void {
    const instance = this.dynamicComponentRef()?.instance
    if (!instance || this.sessionPaused()) return
    this.pausedByStudent = !this.executionPaused()
    if (this.pausedByStudent) instance.pause?.()
    else instance.resume?.()
    this.executionPaused.set(this.pausedByStudent)
    this.syncStopwatchPause()
  }

  readonly practice = signal<Practice | null>(null)
  readonly loading = signal(true)
  readonly error = signal<string | null>(null)
  readonly bookRefsByExercise = signal<Map<string, BookReference[]>>(new Map())

  readonly currentExercise = computed<PlannedExercise | null>(() =>
    this.orchestrator.currentExercise(this.practice()),
  )

  // ADR-0067: a Quick Practice has no Practice Template — see CONTEXT.md's
  // Quick Practice. Drives hiding the header's "Terminar" button/Finish
  // dialog and the auto-complete path in registerExecution()/skipExercise().
  readonly isQuickPractice = computed<boolean>(() => this.practice()?.templateId === null)

  readonly currentBookRefs = computed<BookReference[]>(() => {
    const ex = this.currentExercise()
    if (!ex?.exerciseId) return []
    return this.bookRefsByExercise().get(ex.exerciseId) ?? []
  })
  readonly doneCount = computed<number>(() => this.orchestrator.doneCount(this.practice()))
  readonly totalCount = computed<number>(() => this.orchestrator.totalCount(this.practice()))
  readonly progressPercent = computed<number>(() =>
    this.orchestrator.progressPercent(this.practice()),
  )

  readonly elapsedSeconds = signal(0)
  readonly formattedElapsed = computed(() => this.orchestrator.formatTime(this.elapsedSeconds()))

  readonly restCountdown = signal(0)
  readonly restTotal = signal(0)
  readonly restRingPercent = computed<number>(() =>
    this.orchestrator.restRingPercent(this.restCountdown(), this.restTotal()),
  )
  readonly ringDashOffset = computed(() => this.orchestrator.ringDashOffset(this.restRingPercent()))

  readonly bottomPanelExpanded = signal(false)
  readonly showFinishDialog = signal(false)

  /** Maximized Execution Mode (issue #373) — CSS-only, never persisted,
   *  scoped to a single exercise (reset by the constructor effect above). */
  readonly maximized = signal(false)
  private lastMaximizedResetExerciseId: string | null = null

  toggleMaximized(): void {
    this.maximized.update((v) => !v)
  }

  /** Unified Exercise Start (issue #386, ADR-0049) — reset per exercise
   *  alongside `maximized` above (same effect). Gates the exercise duration
   *  countdown (`exerciseElapsedSeconds`): it never ticks before the student
   *  presses "Empezar" (and, if configured, the Pre-Start Countdown finishes
   *  or is skipped). */
  readonly exerciseStarted = signal(false)
  private preStartCountdownSeconds = 0
  private readonly stopwatch = new ActiveTimeStopwatch()
  private hasAutoStartedQuickPractice = false
  readonly preStartCountdownActive = signal(false)
  readonly preStartCountdownRemaining = signal(0)
  readonly preStartCountdownTotal = signal(0)
  private preStartCountdownRef: ReturnType<typeof setInterval> | null = null

  /** Why the exercises are not offered (issue #636): the server only records on a
   *  running session, and opening a URL must not start one. */
  readonly gate = signal<'pending' | 'other_active' | 'finished' | null>(null)
  readonly starting = signal(false)
  readonly startError = signal(false)
  private activePracticeId: string | null = null

  private async checkGate(practice: Practice): Promise<void> {
    if (practice.state === 'completed' || practice.state === 'partially_completed') {
      this.gate.set('finished')
    } else if (practice.state === 'pending') {
      // Only one Practice can be active at a time.
      const open = await this.practiceSvc.getPending().catch(() => [])
      const active = open.find((p) => p.state === 'in_progress' || p.state === 'paused')
      this.activePracticeId = active?.id ?? null
      this.gate.set(active ? 'other_active' : 'pending')
    }
  }

  async startSession(): Promise<void> {
    this.starting.set(true)
    this.startError.set(false)
    try {
      this.practice.set(await this.practiceSvc.start(this.practice()!.id))
      this.gate.set(null)
    } catch {
      this.startError.set(true)
    } finally {
      this.starting.set(false)
    }
  }

  /** A full load: the router would reuse this screen with the other Practice's id. */
  openActive(): void {
    window.location.assign(`/practices/${this.activePracticeId}/execute`)
  }

  /** A paused session neither starts nor advances anything (issue #616). */
  readonly sessionPaused = computed(() => this.practice()?.state === 'paused')

  /** Exercise that was already ended when the page reloaded: only its rating is left. */
  private ratingRecoveredFor: string | null = null

  /** Active seconds brought back after a reload, until the exercise goes on. */
  readonly recoveredSeconds = signal<number | null>(null)

  orchestratorTime(seconds: number): string {
    return this.orchestrator.formatTime(seconds)
  }

  discardRecovered(): void {
    const practice = this.practice()
    if (!practice) return
    clearExerciseTime(practice.id)
    // The stopwatch still holds the measure and would write it back.
    this.stopwatch.reset()
    this.ratingRecoveredFor = null
    this.recoveredSeconds.set(null)
    this.exerciseElapsedSeconds.set(0)
    this.exerciseStarted.set(false)
    this.resetForm()
  }

  private saveTime(): void {
    const practice = this.practice()
    const pe = this.currentExercise()
    if (!practice || !pe) return
    const milliseconds = this.stopwatch.milliseconds(pe.id)
    if (milliseconds === null) return
    saveExerciseTime(practice.id, {
      exerciseId: pe.id,
      milliseconds,
      finished: this.dynamicExecutionCompleted(),
    })
  }

  private recoverTime(practice: Practice): void {
    const saved = loadExerciseTime(practice.id)
    const pe = this.orchestrator.currentExercise(practice)
    if (!saved || !pe || saved.exerciseId !== pe.id) return
    this.stopwatch.restore(pe.id, saved.milliseconds)
    this.exerciseElapsedSeconds.set(Math.floor(saved.milliseconds / 1000))
    this.recoveredSeconds.set(Math.floor(saved.milliseconds / 1000))
    this.dynamicExecutionCompleted.set(saved.finished)
    if (saved.finished) {
      // Back on the rating form (issue #634): the exercise ran and is over.
      this.stopwatch.stop()
      this.ratingRecoveredFor = pe.id
      this.exerciseStarted.set(true)
      this.instructionsGateAcknowledgedForExerciseId.set(pe.id)
    }
  }

  onStartClicked(): void {
    if (this.instructionsGateActive() || this.sessionPaused()) return
    if (this.preStartCountdownSeconds > 0) {
      this.beginPreStartCountdown(this.preStartCountdownSeconds)
    } else {
      this.activateExercise()
    }
  }

  skipPreStartCountdown(): void {
    if (this.sessionPaused()) return
    this.stopPreStartCountdown()
    this.activateExercise()
  }

  private beginPreStartCountdown(seconds: number): void {
    this.preStartCountdownTotal.set(seconds)
    this.preStartCountdownRemaining.set(seconds)
    this.preStartCountdownActive.set(true)
    this.preStartCountdownRef = setInterval(() => {
      if (this.sessionPaused()) return
      this.preStartCountdownRemaining.update((n) => {
        if (n <= 1) {
          this.stopPreStartCountdown()
          this.activateExercise()
          return 0
        }
        return n - 1
      })
      this.cdr.markForCheck()
    }, 1000)
  }

  private stopPreStartCountdown(): void {
    if (this.preStartCountdownRef) {
      clearInterval(this.preStartCountdownRef)
      this.preStartCountdownRef = null
    }
    this.preStartCountdownActive.set(false)
  }

  private activateExercise(): void {
    this.exerciseStarted.set(true)
    const pe = this.currentExercise()
    if (pe) {
      // After a reload it goes on from what had been measured (issue #625).
      if (this.recoveredSeconds() === null) this.stopwatch.start(pe.id)
      this.recoveredSeconds.set(null)
      this.syncStopwatchPause()
    }
    this.dynamicComponentRef()?.instance.start()
  }

  /** The stopwatch is the only source of the exercise's active time: the
   *  countdown and the recorded duration both derive from it (issue #544). */
  private refreshExerciseElapsed(): void {
    const pe = this.currentExercise()
    if (!pe) return
    const seconds = this.stopwatch.seconds(pe.id)
    if (seconds === null || seconds === this.exerciseElapsedSeconds()) return
    this.exerciseElapsedSeconds.set(seconds)
    this.saveTime()
  }

  /** Either pause button freezes the stopwatch. */
  private syncStopwatchPause(): void {
    // Nothing is measured before "Empezar", even if the session is resumed (issue #632).
    this.stopwatch.setPaused(
      !this.exerciseStarted() || this.practice()?.state !== 'in_progress' || this.executionPaused(),
    )
    this.saveTime()
  }

  /** Instructions Gate (issue #500, ADR-0068) — a new phase before the
   *  pre-start screen above, not merged into it. All three signals below
   *  are `computed()`, not signal+reset-effect like `maximized`/
   *  `exerciseStarted` — `instructionsGateActive()` must be correct the
   *  instant it's read inside `onStartClicked()`'s guard, including when
   *  that read happens synchronously from within the dynamic-component
   *  creation effect's own Quick Practice auto-start call (constructor,
   *  above) — a signal updated by a *separate* effect can't guarantee it
   *  has already run by then, but a computed() is always current. */
  readonly instructionsGatePreference = signal<InstructionsGatePreference>('respect_exercise')
  private readonly instructionsGateAcknowledgedForExerciseId = signal<string | null>(null)

  readonly instructionsGateApplies = computed<boolean>(() => {
    const pe = this.currentExercise()
    if (!pe) return false
    return this.orchestrator.instructionsGateApplies(
      pe.exerciseInstructionsGateRecommended,
      this.instructionsGatePreference(),
    )
  })

  readonly instructionsGateAcknowledged = computed<boolean>(
    () => this.instructionsGateAcknowledgedForExerciseId() === (this.currentExercise()?.id ?? null),
  )

  readonly instructionsGateActive = computed<boolean>(
    () => this.instructionsGateApplies() && !this.instructionsGateAcknowledged(),
  )

  onInstructionsGateConfirmed(): void {
    this.instructionsGateAcknowledgedForExerciseId.set(this.currentExercise()?.id ?? null)
    if (this.isQuickPractice()) {
      this.onStartClicked()
    }
  }

  onInstructionsGateSkip(): void {
    void this.skipExercise()
  }

  readonly rating = signal(0)
  readonly actualBpm = signal<number | null>(null)
  readonly criteriaMet = signal<boolean | null>(null)
  private readonly checklistResults = signal<{ text: string; met: boolean }[] | null>(null)
  readonly execNotes = signal<string | null>(null)
  readonly execError = signal<string | null>(null)

  readonly repCount = signal(0)
  readonly criterionReached = computed<boolean>(() => {
    return this.orchestrator.criterionReached(this.currentExercise(), this.repCount())
  })
  readonly currentExerciseInstructions = computed<string | null>(() => {
    return this.currentExercise()?.exerciseInstructions ?? null
  })
  readonly exerciseElapsedSeconds = signal(0)
  readonly exerciseCountdownSeconds = computed<number>(() =>
    this.orchestrator.exerciseCountdownSeconds(
      this.currentExercise(),
      this.exerciseElapsedSeconds(),
    ),
  )
  // ADR-0067: null (not "00:00") when the current exercise is 'indefinite' —
  // ExerciseExecutionShellComponent only renders the countdown widget when
  // timeRemaining is truthy, so this omits it entirely rather than showing
  // a countdown that doesn't mean anything.
  readonly exerciseCountdownFormatted = computed<string | null>(() => {
    const pe = this.currentExercise()
    if (pe?.plannedDurationMode === 'indefinite') return null
    return this.orchestrator.formatTime(this.exerciseCountdownSeconds())
  })
  readonly exerciseTimerExpired = computed<boolean>(() =>
    this.orchestrator.exerciseTimerExpired(this.currentExercise(), this.exerciseElapsedSeconds()),
  )

  readonly overallRating = signal(0)
  readonly overallNotes = signal<string | null>(null)
  readonly keybindings = signal<ExecutionKeybindings>(DEFAULT_KEYBINDINGS)
  readonly guitarProDisplay = signal<GuitarProDisplayPreferences>(DEFAULT_GUITAR_PRO_DISPLAY)
  readonly showRatingRequired = signal(false)

  /** Metrónomo (issue #454) — see the resolution effect in the constructor. */
  readonly defaultMetronomePresetId = signal<string | null>(null)
  readonly metronomePreset = signal<MetronomePreset | null>(null)
  private lastResolvedMetronomePresetId: string | null = null
  /** Stops the click immediately on Terminar, independent of `exerciseStarted`
   *  (which must stay `true` through the rating phase for the footer's own
   *  button visibility — see ExerciseExecutionShellComponent's
   *  `metronomeRunning` input doc). Also mutes once the exercise's own
   *  duration countdown reaches zero — the countdown itself is otherwise
   *  purely visual (many types loop past it until Terminar is pressed), but
   *  a click that keeps playing past the allotted time with no way to know
   *  it's overrunning is confusing, especially in Maximized Mode where the
   *  countdown shrinks to a small corner widget. The exercise itself keeps
   *  running — this only silences the metronome, it doesn't auto-finish.
   *  Also mutes while `executionPaused` — the shared "Pausar" button pauses
   *  the child execution component's own timer/cursor, but nothing about
   *  that touched the metronome widget's `started` input independently
   *  (issue #542). */
  readonly metronomeRunning = computed(
    () =>
      this.exerciseStarted() &&
      !this.dynamicExecutionCompleted() &&
      !this.exerciseTimerExpired() &&
      !this.executionPaused(),
  )

  // Registry-driven execution component (ADR-0042). A type opts into this path
  // simply by setting `executionComponent` on its plugin — no branching here
  // needs to know which type IDs have migrated.
  readonly dynamicExecutionHost = viewChild('dynamicExecutionHost', { read: ViewContainerRef })
  readonly dynamicExecutionCompleted = signal(false)
  readonly hasDynamicExecutionComponent = computed(() => {
    const pe = this.currentExercise()
    if (!pe?.snapshotExerciseType) return false
    return !!this.exerciseTypeRegistry.resolve(pe.snapshotExerciseType)?.executionComponent
  })
  // Maximized Execution Mode (issue #377): only offered for types whose
  // execution component renders an enlargeable visual diagram, and never
  // during a Rest interval — there's nothing to enlarge in either case.
  readonly canMaximize = computed(() => {
    const pe = this.currentExercise()
    if (!pe?.snapshotExerciseType || this.restCountdown() > 0) return false
    return !!this.exerciseTypeRegistry.resolve(pe.snapshotExerciseType)?.hasMaximizableContent
  })
  private readonly dynamicComponentRef = signal<ComponentRef<ExerciseExecutionComponent> | null>(
    null,
  )
  readonly executionPaused = signal(false)
  /** The exercise's own pause button, which outlives a session pause. */
  private pausedByStudent = false
  /** The session pause still on its way to the server. */
  private pausing: Promise<unknown> | null = null
  readonly showPauseExecutionButton = computed(() => {
    const instance = this.dynamicComponentRef()?.instance
    return (
      this.hasDynamicExecutionComponent() &&
      !this.dynamicExecutionCompleted() &&
      !!instance?.pause &&
      !!instance?.resume
    )
  })
  private dynamicComponentExerciseId: string | null = null
  private dynamicComponentSub: Subscription | null = null
  private dynamicDisplayPrefsSub: Subscription | null = null

  readonly pendingCount = computed<number>(() => this.orchestrator.pendingCount(this.practice()))

  get actualBpmValue(): number | null {
    return this.actualBpm()
  }
  set actualBpmValue(v: number | null) {
    this.actualBpm.set(v)
  }

  get execNotesValue(): string | null {
    return this.execNotes()
  }
  set execNotesValue(v: string | null) {
    this.execNotes.set(v)
  }

  get overallNotesValue(): string | null {
    return this.overallNotes()
  }
  set overallNotesValue(v: string | null) {
    this.overallNotes.set(v)
  }

  private timerRef: ReturnType<typeof setInterval> | null = null
  private stopwatchRefreshRef: ReturnType<typeof setInterval> | null = null
  private restRef: ReturnType<typeof setInterval> | null = null
  private boundKeydown: ((e: KeyboardEvent) => void) | null = null

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.settingsSvc.get()
      if (settings.keybindings) {
        this.keybindings.set(settings.keybindings)
      }
      if (settings.guitarProDisplay) {
        this.guitarProDisplay.set(settings.guitarProDisplay)
      }
      this.defaultMetronomePresetId.set(settings.defaultMetronomePresetId ?? null)
      this.instructionsGatePreference.set(settings.instructionsGatePreference ?? 'respect_exercise')
    } catch {
      // keep defaults
    }

    const id = this.route.snapshot.params['id'] as string
    try {
      const p = await this.practiceSvc.getById(id)
      this.practice.set(p)
      this.elapsedSeconds.set(p.activeElapsedSeconds ?? 0)
      this.recoverTime(p)
      await this.checkGate(p)
      this.executionPaused.set(p.state === 'paused')
      if (p.activeRest) {
        this.startRest(p.activeRest.totalSeconds, p.activeRest.remainingSeconds)
      }
      this.loading.set(false)
      void this.loadBookRefs(
        p.plannedExercises.map((pe) => pe.exerciseId).filter((id): id is string => id !== null),
      )
      if (p.templateId) {
        void this.loadPreStartCountdownSeconds(p.templateId)
      } else {
        // Quick Practice (ADR-0067) has no Template to fetch this from —
        // the Practice itself carries it (set from the duration dialog).
        this.preStartCountdownSeconds = p.preStartCountdownSeconds
      }
    } catch {
      this.error.set('load-failed')
      this.loading.set(false)
      return
    }

    this.timerRef = setInterval(() => {
      if (this.practice()?.state === 'in_progress') {
        this.elapsedSeconds.update((s) => s + 1)
        this.cdr.markForCheck()
      }
    }, 1000)
    // Sampled faster than once a second so the countdown never visibly skips:
    // the stopwatch's seconds don't line up with this interval's ticks.
    this.stopwatchRefreshRef = setInterval(() => this.refreshExerciseElapsed(), 250)

    // The last fraction of a second before leaving or reloading.
    window.addEventListener('pagehide', this.onPageHide)

    if (!IS_TOUCH) {
      this.boundKeydown = (e: KeyboardEvent) => this.onKeydown(e)
      document.addEventListener('keydown', this.boundKeydown)
    }
  }

  private async loadBookRefs(exerciseIds: string[]): Promise<void> {
    const map = new Map<string, BookReference[]>()
    await Promise.all(
      exerciseIds.map(async (exId) => {
        try {
          const refs = await this.bookRefSvc.getByExercise(exId)
          if (refs.length > 0) map.set(exId, refs)
        } catch {
          // silently ignore
        }
      }),
    )
    this.bookRefsByExercise.set(map)
  }

  private async loadPreStartCountdownSeconds(templateId: string): Promise<void> {
    try {
      const template = await this.templateSvc.getOne(templateId)
      this.preStartCountdownSeconds = template.preStartCountdownSeconds
    } catch {
      // best-effort — falls back to 0 (no Pre-Start Countdown)
    }
  }

  private readonly onPageHide = () => this.saveTime()

  ngOnDestroy(): void {
    this.saveTime()
    window.removeEventListener('pagehide', this.onPageHide)
    this.destroyDynamicComponent()
    if (this.timerRef) {
      clearInterval(this.timerRef)
      this.timerRef = null
    }
    if (this.stopwatchRefreshRef) {
      clearInterval(this.stopwatchRefreshRef)
      this.stopwatchRefreshRef = null
    }
    if (this.restRef) {
      clearInterval(this.restRef)
      this.restRef = null
    }
    this.stopPreStartCountdown()
    if (this.boundKeydown) {
      document.removeEventListener('keydown', this.boundKeydown)
    }
  }

  /** Header's own Pausar/Reanudar — persists Practice.state to the backend
   *  (resumable across reloads), unlike the shell's own pause button
   *  (`onPauseToggleExecution`, only shown for types with pause()/resume()
   *  of their own). Also drives `executionPaused` and the current exercise
   *  component's pause() — previously only the elapsed-time timer stopped,
   *  the metronome kept clicking (issue #542): CONTEXT.md's Metrónomo entry
   *  documents it as pausing/resuming "exactly in sync with
   *  Pausar/Reanudar", which this button — not the shell's — is the one
   *  always visible to reach that state via, regardless of exercise type. */
  /** Header's own Pausar/Reanudar — persists Practice.state to the backend
   *  (resumable across reloads), unlike the shell's own pause button
   *  (`onPauseToggleExecution`, only shown for types with pause()/resume()
   *  of their own). Also drives `executionPaused` and the current exercise
   *  component's pause() — previously only the elapsed-time timer stopped,
   *  the metronome kept clicking (issue #542): CONTEXT.md's Metrónomo entry
   *  documents it as pausing/resuming "exactly in sync with
   *  Pausar/Reanudar", which this button — not the shell's — is the one
   *  always visible to reach that state via, regardless of exercise type. */
  async pause(): Promise<void> {
    // Paused at once: nothing may advance while the server answers (issue #639).
    this.applyPause()
    this.pausing = this.practiceSvc.pause(this.practice()!.id)
    try {
      await this.pausing
    } catch (err) {
      this.applyResume()
      throw err
    }
  }

  async resume(): Promise<void> {
    // The server must not get the resume before the pause. A rejected pause has
    // already been undone, so there is nothing left to resume (issue #660).
    try {
      await this.pausing
    } catch {
      return
    }
    await this.practiceSvc.resume(this.practice()!.id)
    this.applyResume()
  }

  private applyPause(): void {
    this.practice.update((p) => (p ? { ...p, state: 'paused' } : p))
    this.dynamicComponentRef()?.instance.pause?.()
    this.executionPaused.set(true)
    this.syncStopwatchPause()
  }

  private applyResume(): void {
    this.practice.update((p) => (p ? { ...p, state: 'in_progress' } : p))
    // Some types start playing on resume(), so an unstarted one is left alone,
    // and so is one the student had paused on its own (issue #651).
    if (this.exerciseStarted() && !this.pausedByStudent) {
      this.dynamicComponentRef()?.instance.resume?.()
    }
    this.executionPaused.set(this.pausedByStudent)
    this.syncStopwatchPause()
  }

  async registerExecution(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe || this.sessionPaused()) return
    if (this.rating() === 0) {
      this.showRatingRequired.set(true)
      return
    }
    this.execError.set(null)
    try {
      const updated = await this.practiceSvc.execute(this.practice()!.id, pe.id, {
        rating: this.rating(),
        actualBpm: this.actualBpm(),
        criteriaMet: this.resolveCriteriaMet(pe),
        notes: this.execNotes(),
        durationSeconds: this.stopwatch.seconds(pe.id),
        checklistResults:
          pe.snapshotSuccessCriteria?.type === 'checklist' ? this.checklistResults() : null,
      })
      clearExerciseTime(updated.id)
      this.recoveredSeconds.set(null)
      this.practice.set(updated)
      this.resetForm()
      this.exerciseElapsedSeconds.set(0)
      if (updated.activeRest) {
        this.startRest(updated.activeRest.totalSeconds)
      }
      if (this.currentExercise() === null && this.isQuickPractice()) {
        await this.autoCompleteQuickPractice()
      }
    } catch (err) {
      console.error('registerExecution failed', err)
      this.execError.set(this.extractErrorMessage(err))
    }
  }

  /** ADR-0067 — replaces the manual "Terminar práctica" + overall-rating
   *  dialog for a Quick Practice: once its one Planned Exercise leaves
   *  pending (performed or skipped), the Practice completes on its own,
   *  redundant overall rating skipped, straight back to the listing. */
  private async autoCompleteQuickPractice(): Promise<void> {
    await this.practiceSvc.complete(this.practice()!.id, { overallRating: null, notes: null })
    void this.router.navigate(['/practices/quick'])
  }

  private extractErrorMessage(err: unknown): string {
    const e = err as { error?: { error?: string }; message?: string }
    return e?.error?.error ?? e?.message ?? 'No se pudo registrar la ejecución'
  }

  async skipExercise(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe || this.sessionPaused()) return
    const updated = await this.practiceSvc.skip(this.practice()!.id, pe.id)
    clearExerciseTime(updated.id)
    this.recoveredSeconds.set(null)
    this.practice.set(updated)
    this.resetForm()
    this.exerciseElapsedSeconds.set(0)
    if (this.currentExercise() === null && this.isQuickPractice()) {
      await this.autoCompleteQuickPractice()
    }
  }

  skipRest(): void {
    if (this.sessionPaused()) return
    this.stopRest()
    this.restCountdown.set(0)
    void this.practiceSvc.endRest(this.practice()!.id, true)
  }

  async completePractice(): Promise<void> {
    await this.practiceSvc.complete(this.practice()!.id, {
      overallRating: this.overallRating() || null,
      notes: this.overallNotes(),
    })
    void this.router.navigate(['/practices'])
  }

  keybindingLabel(action: keyof ExecutionKeybindings): string {
    return `[${this.keybindings()[action]}]`
  }

  onDoneClicked(): void {
    void this.registerExecution()
  }

  onChecklistResult(event: {
    checklistResults: { text: string; met: boolean }[]
    criteriaMet: boolean
  }): void {
    this.criteriaMet.set(event.criteriaMet)
    this.checklistResults.set(event.checklistResults)
  }

  private resolveCriteriaMet(pe: PlannedExercise): boolean | null {
    return this.orchestrator.resolveCriteriaMet(pe, {
      actualBpm: this.actualBpm(),
      criteriaMet: this.criteriaMet(),
      repCount: this.repCount(),
    })
  }

  private startRest(totalSeconds: number, remaining = totalSeconds): void {
    this.stopRest()
    this.restTotal.set(totalSeconds)
    this.restCountdown.set(remaining)
    this.restRef = setInterval(() => {
      if (this.sessionPaused()) return
      this.restCountdown.update((n) => {
        if (n <= 1) {
          this.stopRest()
          void this.practiceSvc.endRest(this.practice()!.id, false)
          return 0
        }
        return n - 1
      })
      this.cdr.markForCheck()
    }, 1000)
  }

  private stopRest(): void {
    if (this.restRef) {
      clearInterval(this.restRef)
      this.restRef = null
    }
  }

  private resetForm(): void {
    const draft = this.orchestrator.emptyDraft()
    this.rating.set(draft.rating)
    this.execError.set(null)
    this.actualBpm.set(draft.actualBpm)
    this.criteriaMet.set(draft.criteriaMet)
    this.checklistResults.set(draft.checklistResults)
    this.execNotes.set(draft.execNotes)
    this.repCount.set(draft.repCount)
    this.showRatingRequired.set(draft.showRatingRequired)
    this.dynamicExecutionCompleted.set(false)
  }

  private onKeydown(e: KeyboardEvent): void {
    if (this.gate()) return
    if (e.key === 'Escape' && this.maximized()) {
      this.maximized.set(false)
      return
    }
    // During a Rest the next exercise is not on screen yet (issue #638).
    if (this.restCountdown() > 0 || isShortcutBlocked(e)) return
    const kb = this.keybindings()

    const matchKey = (key: string): boolean => {
      if (key === 'Space') return e.key === ' '
      return e.key.toLowerCase() === key.toLowerCase()
    }

    if (matchKey(kb.register)) {
      e.preventDefault()
      void this.registerExecution()
    } else if (matchKey(kb.skip) && !this.isQuickPractice()) {
      // ADR-0067 — Saltar is removed from Quick Practice's UI entirely; the
      // keyboard shortcut must not be a back door around that.
      e.preventDefault()
      void this.skipExercise()
    }
  }
}
