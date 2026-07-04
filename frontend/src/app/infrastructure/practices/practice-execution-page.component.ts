import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  effect,
  ChangeDetectorRef,
} from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { ProgressBar } from 'primeng/progressbar'
import { Button } from 'primeng/button'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { Dialog } from 'primeng/dialog'
import { InputNumber } from 'primeng/inputnumber'
import { Textarea } from 'primeng/textarea'
import { Checkbox } from 'primeng/checkbox'
import { Editor } from 'primeng/editor'
import { PracticeService } from '../../application/practice.service'
import { BookReferenceService } from '../../application/book-reference.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { ScalesExecutionComponent } from '../exercises/scales-execution.component'
import { StrummingPatternDiagramComponent } from '../shared/strumming-pattern-diagram.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { Practice, PlannedExercise, SuccessCriterionPayload } from '../../domain/practice'
import type { BookReference } from '../../domain/book-reference'
import { FretboardNotesExecutionComponent } from '../exercises/fretboard-notes-execution.component'
import { FretboardSweepExecutionComponent } from '../exercise-types/fretboard-sweep-execution.component'
import { ChordChangesExecutionComponent } from '../exercise-types/chord-changes-execution.component'
import { ChordProgressionExecutionComponent } from '../exercise-types/chord-progression-execution.component'
import { DegreeChangesExecutionComponent } from '../exercise-types/degree-changes-execution.component'
import { SightReadingExecutionComponent } from '../exercise-types/sight-reading-execution.component'
import { ScaleService } from '../../application/scale.service'
import type { Scale } from '../../domain/scale'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import type { DegreesDrill } from '../../domain/degrees-drill'
import { SweepDrillService } from '../../application/sweep-drill.service'
import type { SweepDrill } from '../../domain/sweep-drill'
import { CriteriaListExecutionComponent } from '../shared/criteria-list-execution.component'

const IS_TOUCH = typeof window !== 'undefined' && 'ontouchstart' in window
const CIRCUMFERENCE = 2 * Math.PI * 54

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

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
    Textarea,
    Checkbox,
    Editor,
    ScalesExecutionComponent,
    StrummingPatternDiagramComponent,
    FretboardNotesExecutionComponent,
    FretboardSweepExecutionComponent,
    ChordChangesExecutionComponent,
    ChordProgressionExecutionComponent,
    DegreeChangesExecutionComponent,
    SightReadingExecutionComponent,
    CriteriaListExecutionComponent,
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
        padding-bottom: 80px;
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

      .exercise-card {
        max-width: 720px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }

      .exercise-card__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }

      .exercise-card__header-left {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .exercise-card__header-timer {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 2px;
        padding-top: 4px;
      }

      .exercise-card__title-row {
        display: flex;
        align-items: baseline;
        gap: 12px;
        flex-wrap: wrap;
      }

      .exercise-title {
        font-size: var(--text-xl);
        font-weight: 600;
        color: var(--text-color);
        margin: 0;
      }

      .exercise-category {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }

      .exercise-type {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--primary-color);
      }

      .exercise-variation {
        font-size: var(--text-base);
        color: var(--primary-color);
        margin: 0;
      }

      .exercise-meta {
        display: flex;
        gap: 16px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        flex-wrap: wrap;
        align-items: center;
      }

      .exercise-timer-block {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 1px;
      }

      .exercise-timer-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        line-height: 1;
      }

      .exercise-timer {
        font-size: var(--text-base);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: var(--text-color-secondary);
        transition: color 0.3s ease;
      }

      .exercise-timer--expired {
        color: var(--warning-color);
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

      .criterion-title {
        font-size: var(--text-lg);
        font-weight: 500;
        color: var(--text-color);
        margin: 0;
      }

      .criterion-free {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .criterion-free__content {
        font-size: var(--text-base);
        color: var(--text-color);
        line-height: 1.5;
      }

      .criterion-free__check {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        font-size: var(--text-base);
      }

      .criterion-bpm {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .criterion-bpm__label {
        font-size: var(--text-base);
        font-weight: 500;
        color: var(--text-color);
        margin: 0;
      }

      .criterion-bpm__result {
        font-size: var(--text-sm);
        font-weight: 600;
        margin: 0;
      }

      .criterion-bpm__result--met {
        color: var(--success-color);
      }

      .criterion-bpm__result--not-met {
        color: var(--danger-color);
      }

      .criterion-counter {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 8px 0;
        transition: background 0.3s ease;
        border-radius: 8px;
      }

      .criterion-counter--reached {
        background: color-mix(in srgb, var(--success-color) 10%, transparent);
      }

      .criterion-counter__target {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
      }

      .criterion-ring {
        position: relative;
        width: 120px;
        height: 120px;
      }

      .criterion-ring__svg {
        width: 120px;
        height: 120px;
        transform: rotate(-90deg);
      }

      .criterion-ring__track {
        fill: none;
        stroke: var(--surface-border);
        stroke-width: 8;
      }

      .criterion-ring__fill {
        fill: none;
        stroke: var(--primary-color);
        stroke-width: 8;
        stroke-linecap: round;
        stroke-dasharray: 339.3;
        transition:
          stroke-dashoffset 0.4s ease,
          stroke 0.3s ease;
      }

      .criterion-ring__fill--reached {
        stroke: var(--success-color);
      }

      .criterion-ring__content {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        line-height: 1;
      }

      .criterion-ring__fraction {
        font-size: calc(var(--text-2xl) * 0.9);
        font-weight: 700;
        color: var(--text-color);
        font-variant-numeric: tabular-nums;
        transition: color 0.3s ease;
      }

      .criterion-ring--reached .criterion-ring__fraction {
        color: var(--success-color);
      }

      .criterion-counter__reached-msg {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--success-color);
        margin: 0;
      }

      .criterion-counter__buttons {
        display: flex;
        gap: 12px;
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

      .exercise-card__actions {
        display: flex;
        gap: 12px;
        align-items: center;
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
        max-width: 720px;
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

      @media (max-width: 767px) {
        .execution-header {
          padding: 0 16px;
          height: 56px;
          flex-wrap: wrap;
          gap: 8px;
        }

        .execution-content {
          padding: 16px;
          padding-bottom: 80px;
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

        .exercise-card__actions {
          flex-direction: column;
        }

        .exercise-card__actions p-button {
          width: 100%;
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
    } @else if (practice()) {
      <div class="execution-page">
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
            <p-button
              severity="secondary"
              [label]="'execution.finish' | translate"
              icon="pi pi-stop"
              (onClick)="showFinishDialog.set(true)"
            />
          </div>
        </div>

        @if (practice()!.state === 'paused') {
          <div class="paused-banner">
            {{ 'execution.paused_banner' | translate }}
          </div>
        }

        <div class="execution-content">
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
              @if (nextExercise()) {
                <p class="rest-next">
                  {{
                    'execution.rest.next'
                      | translate: { name: nextExercise()!.snapshotExerciseName }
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
            <div class="exercise-card">
              <div class="exercise-card__header">
                <div class="exercise-card__header-left">
                  <div class="exercise-card__title-row">
                    <h2 class="exercise-title">{{ currentExercise()!.snapshotExerciseName }}</h2>
                  </div>
                  @if (currentExercise()!.snapshotVariationName) {
                    <p class="exercise-variation">
                      {{
                        'execution.exercise.variation'
                          | translate: { name: currentExercise()!.snapshotVariationName }
                      }}
                    </p>
                  }
                  <div class="exercise-meta">
                    @if (currentExercise()!.snapshotExerciseType) {
                      <span class="exercise-type">
                        {{ 'execution.exercise.type' | translate }}:
                        {{ 'exercise.type_' + currentExercise()!.snapshotExerciseType | translate }}
                      </span>
                    }
                    <span class="exercise-difficulty">
                      {{
                        'execution.exercise.difficulty'
                          | translate: { value: currentExercise()!.snapshotDifficulty }
                      }}
                    </span>
                    @if (
                      currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm
                    ) {
                      <span class="exercise-bpm">
                        {{
                          'execution.exercise.bpm'
                            | translate
                              : {
                                  value:
                                    currentExercise()!.snapshotVariationBpm ??
                                    currentExercise()!.snapshotBpm,
                                }
                        }}
                      </span>
                    }
                    @if (currentExercise()!.snapshotCategoryName) {
                      <span class="exercise-category">
                        {{ 'execution.exercise.category' | translate }}:
                        {{ currentExercise()!.snapshotCategoryName }}
                      </span>
                    }
                  </div>
                </div>
                <div class="exercise-card__header-timer">
                  <span class="exercise-timer-label">{{
                    'execution.exercise.time_remaining' | translate
                  }}</span>
                  <span
                    class="exercise-timer"
                    [class.exercise-timer--expired]="exerciseTimerExpired()"
                    >{{ exerciseCountdownFormatted() }}</span
                  >
                </div>
              </div>

              @if (currentExercise()!.exerciseNotes) {
                <div class="exercise-instructions">
                  <h3 class="criterion-title">
                    {{ 'execution.exercise.instructions' | translate }}
                  </h3>
                  <div [innerHTML]="currentExercise()!.exerciseNotes"></div>
                </div>
              }

              @if (
                currentExercise()!.snapshotExerciseType === 'fretboard_notes' ||
                currentExercise()!.snapshotExerciseType === 'fretboard_sweep' ||
                currentExercise()!.snapshotExerciseType === 'chord_changes' ||
                currentExercise()!.snapshotExerciseType === 'chord_progression' ||
                currentExercise()!.snapshotExerciseType === 'degree_changes' ||
                currentExercise()!.snapshotExerciseType === 'sight_reading'
              ) {
                @if (!fretboardCompleted()) {
                  @if (currentExercise()!.snapshotExerciseType === 'fretboard_notes') {
                    <app-fretboard-notes-execution
                      [payload]="$any(currentExercise()!.snapshotPayload)"
                      [successCriteria]="currentExercise()!.snapshotSuccessCriteria"
                      (completed)="onFretboardCompleted($event)"
                    />
                  } @else if (currentExercise()!.snapshotExerciseType === 'fretboard_sweep') {
                    @if (sweepDrillError()) {
                      <p style="color: var(--red-400)">
                        {{ 'fretboard_sweep.execution.drill_load_error' | translate }}
                      </p>
                    } @else if (sweepDrill(); as drill) {
                      <app-fretboard-sweep-execution
                        [payload]="$any(currentExercise()!.snapshotPayload)"
                        [drill]="drill"
                        [successCriterion]="
                          currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion
                        "
                        [keybindings]="keybindings()"
                        (criterionResult)="onSweepCompleted($event)"
                      />
                    } @else {
                      <p>{{ 'common.loading' | translate }}</p>
                    }
                  } @else if (currentExercise()!.snapshotExerciseType === 'chord_changes') {
                    <app-chord-changes-execution
                      [payload]="$any(currentExercise()!.snapshotPayload)"
                      [successCriterion]="
                        currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion
                      "
                      [bpm]="
                        currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm
                      "
                      [keybindings]="keybindings()"
                      (criterionResult)="onSweepCompleted($event)"
                    />
                  } @else if (currentExercise()!.snapshotExerciseType === 'chord_progression') {
                    <app-chord-progression-execution
                      [payload]="$any(currentExercise()!.snapshotPayload)"
                      [successCriterion]="
                        currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion
                      "
                      [bpm]="
                        currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm
                      "
                      [keybindings]="keybindings()"
                      (criterionResult)="onSweepCompleted($event)"
                    />
                  } @else if (currentExercise()!.snapshotExerciseType === 'degree_changes') {
                    @if (degreesDrillError()) {
                      <p style="color: var(--red-400)">
                        {{ 'degree_changes.execution.drill_load_error' | translate }}
                      </p>
                    } @else if (degreesDrill(); as drill) {
                      <app-degree-changes-execution
                        [payload]="$any(currentExercise()!.snapshotPayload)"
                        [drill]="drill"
                        [bpm]="
                          currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm
                        "
                        [successCriterion]="
                          currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion
                        "
                        [keybindings]="keybindings()"
                        (criterionResult)="onSweepCompleted($event)"
                      />
                    } @else {
                      <p>{{ 'common.loading' | translate }}</p>
                    }
                  } @else {
                    @if (srScaleError()) {
                      <p style="color: var(--red-400)">
                        {{ 'exercise.load_error' | translate }}
                      </p>
                    } @else if (srScale(); as srsc) {
                      <app-sight-reading-execution
                        [payload]="$any(currentExercise()!.snapshotPayload)"
                        [scale]="srsc"
                        [bpm]="
                          currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm
                        "
                        [successCriterion]="
                          currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion
                        "
                        (criterionResult)="onSweepCompleted($event)"
                      />
                    } @else {
                      <p>{{ 'common.loading' | translate }}</p>
                    }
                  }
                  <div style="text-align: center">
                    <p-button
                      [text]="true"
                      severity="secondary"
                      [label]="'execution.action.skip' | translate"
                      (onClick)="skipExercise()"
                    />
                  </div>
                } @else {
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
                    </div>
                    <div class="form-field">
                      <label class="form-label">{{ 'execution.form.notes' | translate }}</label>
                      <p-editor [(ngModel)]="execNotesValue" [style]="{ height: '120px' }">
                        <ng-template #header>
                          <span class="ql-formats">
                            <select class="ql-header">
                              <option value="1"></option>
                              <option value="2"></option>
                              <option value="3"></option>
                              <option selected></option>
                            </select>
                          </span>
                          <span class="ql-formats">
                            <button type="button" class="ql-bold"></button>
                            <button type="button" class="ql-italic"></button>
                            <button type="button" class="ql-underline"></button>
                            <button type="button" class="ql-strike"></button>
                          </span>
                          <span class="ql-formats">
                            <button type="button" class="ql-list" value="ordered"></button>
                            <button type="button" class="ql-list" value="bullet"></button>
                            <button type="button" class="ql-indent" value="-1"></button>
                            <button type="button" class="ql-indent" value="+1"></button>
                          </span>
                          <span class="ql-formats">
                            <button type="button" class="ql-blockquote"></button>
                            <button type="button" class="ql-code-block"></button>
                          </span>
                          <span class="ql-formats">
                            <select class="ql-align"></select>
                          </span>
                          <span class="ql-formats">
                            <button type="button" class="ql-link"></button>
                          </span>
                          <span class="ql-formats">
                            <button type="button" class="ql-clean"></button>
                          </span>
                        </ng-template>
                      </p-editor>
                    </div>
                  </div>
                  @if (execError()) {
                    <p class="rating-required">{{ execError() }}</p>
                  }
                  <div class="exercise-card__actions">
                    <p-button
                      [label]="'execution.action.register' | translate"
                      (onClick)="registerExecution()"
                    />
                    <p-button
                      [text]="true"
                      severity="secondary"
                      [label]="'execution.action.skip' | translate"
                      (onClick)="skipExercise()"
                    />
                  </div>
                }
              } @else {
                @if (
                  currentExercise()!.snapshotExerciseType === 'scales' &&
                  currentExercise()!.snapshotPayload
                ) {
                  <div class="exercise-card__type-content">
                    <app-scales-execution
                      [payload]="currentExercise()!.snapshotPayload!"
                      [bpm]="
                        currentExercise()!.snapshotVariationBpm ?? currentExercise()!.snapshotBpm
                      "
                    />
                  </div>
                }

                @if (
                  currentExercise()!.snapshotExerciseType === 'strumming' && strummingPattern()
                ) {
                  <div class="exercise-card__type-content">
                    <app-strumming-pattern-diagram
                      [pattern]="strummingPattern()!"
                      [showLegend]="true"
                    />
                  </div>
                }

                @if (currentExercise()!.snapshotSuccessCriteria) {
                  <div class="exercise-card__criterion">
                    <h3 class="criterion-title">{{ 'execution.criterion.title' | translate }}</h3>

                    @switch (currentExercise()!.snapshotSuccessCriteria!.type) {
                      @case ('free') {
                        <div class="criterion-free">
                          @if (currentExercise()!.snapshotSuccessCriteria!.content) {
                            <div
                              class="criterion-free__content"
                              [innerHTML]="currentExercise()!.snapshotSuccessCriteria!.content"
                            ></div>
                          }
                          <label class="criterion-free__check">
                            <p-checkbox
                              [(ngModel)]="criteriaMetBool"
                              [binary]="true"
                              inputId="criterion-free-check"
                            />
                            <span>{{ 'execution.criterion.free.met' | translate }}</span>
                          </label>
                        </div>
                      }
                      @case ('bpm_target') {
                        <div class="criterion-bpm">
                          <p class="criterion-bpm__label">
                            {{
                              'execution.criterion.bpm_target.label'
                                | translate
                                  : { bpm: currentExercise()!.snapshotSuccessCriteria!.bpm }
                            }}
                          </p>
                          @if (actualBpm() !== null) {
                            <p
                              class="criterion-bpm__result"
                              [class.criterion-bpm__result--met]="
                                actualBpm()! >= currentExercise()!.snapshotSuccessCriteria!.bpm!
                              "
                              [class.criterion-bpm__result--not-met]="
                                actualBpm()! < currentExercise()!.snapshotSuccessCriteria!.bpm!
                              "
                            >
                              @if (
                                actualBpm()! >= currentExercise()!.snapshotSuccessCriteria!.bpm!
                              ) {
                                {{ 'execution.criterion.bpm_target.met' | translate }}
                              } @else {
                                {{ 'execution.criterion.bpm_target.not_met' | translate }}
                              }
                            </p>
                          }
                        </div>
                      }
                      @case ('repetitions') {
                        <div
                          class="criterion-counter"
                          [class.criterion-counter--reached]="criterionReached()"
                        >
                          <p class="criterion-counter__target">
                            {{
                              'execution.criterion.repetitions.target'
                                | translate
                                  : { count: currentExercise()!.snapshotSuccessCriteria!.count }
                            }}
                          </p>
                          <div
                            class="criterion-ring"
                            [class.criterion-ring--reached]="criterionReached()"
                          >
                            <svg class="criterion-ring__svg" viewBox="0 0 120 120">
                              <circle class="criterion-ring__track" cx="60" cy="60" r="54" />
                              <circle
                                class="criterion-ring__fill"
                                cx="60"
                                cy="60"
                                r="54"
                                [style.stroke-dashoffset]="criterionRingOffset()"
                                [class.criterion-ring__fill--reached]="criterionReached()"
                              />
                            </svg>
                            <div class="criterion-ring__content">
                              <span class="criterion-ring__fraction"
                                >{{ repCount() }}/{{
                                  currentExercise()!.snapshotSuccessCriteria!.count
                                }}</span
                              >
                            </div>
                          </div>
                          @if (criterionReached()) {
                            <p class="criterion-counter__reached-msg">
                              {{ 'execution.criterion.repetitions.reached' | translate }}
                            </p>
                          }
                          <div class="criterion-counter__buttons">
                            <p-button
                              icon="pi pi-refresh"
                              [rounded]="true"
                              severity="secondary"
                              [ariaLabel]="keybindingLabel('reset')"
                              (onClick)="resetRep()"
                            />
                            <p-button
                              icon="pi pi-plus"
                              [rounded]="true"
                              severity="primary"
                              [ariaLabel]="keybindingLabel('increment')"
                              (onClick)="incrementRep()"
                            />
                          </div>
                        </div>
                      }
                      @case ('consecutive_repetitions') {
                        <div
                          class="criterion-counter criterion-counter--consecutive"
                          [class.criterion-counter--reached]="criterionReached()"
                        >
                          <p class="criterion-counter__target">
                            {{
                              'execution.criterion.consecutive.target'
                                | translate
                                  : { count: currentExercise()!.snapshotSuccessCriteria!.count }
                            }}
                          </p>
                          <div
                            class="criterion-ring"
                            [class.criterion-ring--reached]="criterionReached()"
                          >
                            <svg class="criterion-ring__svg" viewBox="0 0 120 120">
                              <circle class="criterion-ring__track" cx="60" cy="60" r="54" />
                              <circle
                                class="criterion-ring__fill"
                                cx="60"
                                cy="60"
                                r="54"
                                [style.stroke-dashoffset]="criterionRingOffset()"
                                [class.criterion-ring__fill--reached]="criterionReached()"
                              />
                            </svg>
                            <div class="criterion-ring__content">
                              <span class="criterion-ring__fraction"
                                >{{ repCount() }}/{{
                                  currentExercise()!.snapshotSuccessCriteria!.count
                                }}</span
                              >
                            </div>
                          </div>
                          @if (criterionReached()) {
                            <p class="criterion-counter__reached-msg">
                              {{ 'execution.criterion.consecutive.reached' | translate }}
                            </p>
                          }
                          <div class="criterion-counter__buttons">
                            <p-button
                              [label]="'execution.criterion.consecutive.fail' | translate"
                              [rounded]="true"
                              severity="danger"
                              [ariaLabel]="keybindingLabel('fail')"
                              (onClick)="failRep()"
                            />
                            <p-button
                              icon="pi pi-refresh"
                              [rounded]="true"
                              severity="secondary"
                              [ariaLabel]="keybindingLabel('reset')"
                              (onClick)="resetRep()"
                            />
                            <p-button
                              icon="pi pi-plus"
                              [rounded]="true"
                              severity="primary"
                              [ariaLabel]="keybindingLabel('increment')"
                              (onClick)="incrementRep()"
                            />
                          </div>
                        </div>
                      }
                      @case ('checklist') {
                        <app-criteria-list-execution
                          [items]="currentExercise()!.snapshotSuccessCriteria!.items!"
                          (result)="onChecklistResult($event)"
                        />
                      }
                    }
                  </div>
                }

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
                    <p-editor [(ngModel)]="execNotesValue" [style]="{ height: '200px' }">
                      <ng-template #header>
                        <span class="ql-formats">
                          <select class="ql-header">
                            <option value="1"></option>
                            <option value="2"></option>
                            <option value="3"></option>
                            <option selected></option>
                          </select>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-bold"></button>
                          <button type="button" class="ql-italic"></button>
                          <button type="button" class="ql-underline"></button>
                          <button type="button" class="ql-strike"></button>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-list" value="ordered"></button>
                          <button type="button" class="ql-list" value="bullet"></button>
                          <button type="button" class="ql-indent" value="-1"></button>
                          <button type="button" class="ql-indent" value="+1"></button>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-blockquote"></button>
                          <button type="button" class="ql-code-block"></button>
                        </span>
                        <span class="ql-formats">
                          <select class="ql-align"></select>
                        </span>
                        <span class="ql-formats">
                          <select class="ql-color"></select>
                          <select class="ql-background"></select>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-link"></button>
                          <button type="button" class="ql-image"></button>
                        </span>
                        <span class="ql-formats">
                          <button type="button" class="ql-clean"></button>
                        </span>
                      </ng-template>
                    </p-editor>
                  </div>
                </div>

                @if (execError()) {
                  <p class="rating-required">{{ execError() }}</p>
                }
                <div class="exercise-card__actions">
                  <p-button
                    [label]="'execution.action.register' | translate"
                    (onClick)="registerExecution()"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    [label]="'execution.action.skip' | translate"
                    (onClick)="skipExercise()"
                  />
                </div>
              }
            </div>
          } @else {
            <div class="all-done">
              <p class="all-done__message">{{ 'execution.all_done.message' | translate }}</p>
              <p-button
                [label]="'execution.all_done.action' | translate"
                (onClick)="showFinishDialog.set(true)"
              />
            </div>
          }
        </div>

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

        <p-dialog
          [visible]="showFinishDialog()"
          (visibleChange)="showFinishDialog.set($event)"
          [header]="'execution.finish_dialog.title' | translate"
          [modal]="true"
          [style]="{ width: '480px' }"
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
              <textarea
                pTextarea
                [(ngModel)]="overallNotesValue"
                rows="3"
                [autoResize]="true"
              ></textarea>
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
  private readonly bookRefSvc = inject(BookReferenceService)
  private readonly settingsSvc = inject(UserSettingsService)
  private readonly sweepDrillSvc = inject(SweepDrillService)
  private readonly degreesDrillSvc = inject(DegreesDrillService)
  private readonly scaleSvc = inject(ScaleService)
  private readonly strummingSvc = inject(StrummingPatternService)
  private readonly cdr = inject(ChangeDetectorRef)

  readonly sweepDrill = signal<SweepDrill | null>(null)
  readonly sweepDrillError = signal(false)
  readonly degreesDrill = signal<DegreesDrill | null>(null)
  readonly degreesDrillError = signal(false)
  readonly srScale = signal<Scale | null>(null)
  readonly srScaleError = signal(false)
  readonly strummingPattern = signal<StrummingPattern | null>(null)
  private loadedStrummingKey: string | null = null
  readonly defaultCriterion: SuccessCriterionPayload = { version: 1, type: 'free' }
  private loadedSweepDrillId: string | null = null
  private loadedDegreesDrillId: string | null = null
  private loadedSrScaleId: string | null = null

  constructor() {
    // Load the referenced SweepDrill whenever the active exercise is a
    // fretboard_sweep (its snapshot payload is a drill reference, not expanded).
    effect(() => {
      const pe = this.currentExercise()
      if (pe?.snapshotExerciseType !== 'fretboard_sweep') return
      const payload = pe.snapshotPayload as { sweepDrillId?: string } | null
      const id = payload?.sweepDrillId ?? null
      if (id && id !== this.loadedSweepDrillId) {
        this.loadedSweepDrillId = id
        void this.loadSweepDrill(id)
      }
    })

    // Load the referenced DegreesDrill whenever the active exercise is a
    // degree_changes (its snapshot payload is a drill reference).
    effect(() => {
      const pe = this.currentExercise()
      if (pe?.snapshotExerciseType !== 'degree_changes') return
      const payload = pe.snapshotPayload as { degreesDrillId?: string } | null
      const id = payload?.degreesDrillId ?? null
      if (id && id !== this.loadedDegreesDrillId) {
        this.loadedDegreesDrillId = id
        void this.loadDegreesDrill(id)
      }
    })

    // Load the referenced Scale whenever the active exercise is a sight_reading.
    effect(() => {
      const pe = this.currentExercise()
      if (pe?.snapshotExerciseType !== 'sight_reading') return
      const payload = pe.snapshotPayload as { scaleId?: string } | null
      const id = payload?.scaleId ?? null
      if (id && id !== this.loadedSrScaleId) {
        this.loadedSrScaleId = id
        void this.loadSrScale(id)
      }
    })

    // Load/adapt the StrummingPattern for a strumming exercise: v2 references a
    // library pattern by id; v1 embeds the pattern fields inline.
    effect(() => {
      const pe = this.currentExercise()
      if (pe?.snapshotExerciseType !== 'strumming') return
      const payload = pe.snapshotPayload as Record<string, unknown> | null
      if (!payload || pe.id === this.loadedStrummingKey) return
      this.loadedStrummingKey = pe.id
      if (payload['version'] === 2 && typeof payload['strummingPatternId'] === 'string') {
        void this.loadStrummingPattern(payload['strummingPatternId'] as string)
      } else if (Array.isArray(payload['pattern'])) {
        this.strummingPattern.set(this.adaptEmbeddedStrumming(payload))
      } else {
        this.strummingPattern.set(null)
      }
    })
  }

  readonly practice = signal<Practice | null>(null)
  readonly loading = signal(true)
  readonly error = signal<string | null>(null)
  readonly bookRefsByExercise = signal<Map<string, BookReference[]>>(new Map())

  readonly currentExercise = computed<PlannedExercise | null>(
    () => this.practice()?.plannedExercises.find((pe) => pe.state === 'pending') ?? null,
  )

  readonly currentBookRefs = computed<BookReference[]>(() => {
    const ex = this.currentExercise()
    if (!ex?.exerciseId) return []
    return this.bookRefsByExercise().get(ex.exerciseId) ?? []
  })
  readonly doneCount = computed<number>(
    () => this.practice()?.plannedExercises.filter((pe) => pe.state !== 'pending').length ?? 0,
  )
  readonly totalCount = computed<number>(() => this.practice()?.plannedExercises.length ?? 0)
  readonly progressPercent = computed<number>(() =>
    this.totalCount() === 0 ? 0 : Math.round((this.doneCount() / this.totalCount()) * 100),
  )

  readonly elapsedSeconds = signal(0)
  readonly formattedElapsed = computed(() => formatTime(this.elapsedSeconds()))

  readonly restCountdown = signal(0)
  readonly restTotal = signal(0)
  readonly restRingPercent = computed<number>(() =>
    this.restTotal() === 0 ? 0 : (this.restCountdown() / this.restTotal()) * 100,
  )
  readonly ringDashOffset = computed(() => CIRCUMFERENCE * (1 - this.restRingPercent() / 100))

  readonly bottomPanelExpanded = signal(false)
  readonly showFinishDialog = signal(false)

  readonly rating = signal(0)
  readonly actualBpm = signal<number | null>(null)
  readonly criteriaMet = signal<boolean | null>(null)
  private readonly checklistResults = signal<{ text: string; met: boolean }[] | null>(null)
  readonly execNotes = signal<string | null>(null)
  readonly execError = signal<string | null>(null)

  readonly repCount = signal(0)
  readonly criterionReached = computed<boolean>(() => {
    const c = this.currentExercise()?.snapshotSuccessCriteria
    if (!c?.count) return false
    return this.repCount() >= c.count
  })
  readonly criterionRingOffset = computed<number>(() => {
    const c = this.currentExercise()?.snapshotSuccessCriteria
    const goal = c?.count ?? 0
    if (goal === 0) return CIRCUMFERENCE
    return CIRCUMFERENCE * (1 - Math.min(1, this.repCount() / goal))
  })

  readonly exerciseElapsedSeconds = signal(0)
  readonly exerciseCountdownSeconds = computed<number>(() =>
    Math.max(
      0,
      (this.currentExercise()?.plannedDurationMinutes ?? 0) * 60 - this.exerciseElapsedSeconds(),
    ),
  )
  readonly exerciseCountdownFormatted = computed(() => formatTime(this.exerciseCountdownSeconds()))
  readonly exerciseTimerExpired = computed<boolean>(
    () =>
      this.exerciseElapsedSeconds() >= (this.currentExercise()?.plannedDurationMinutes ?? 0) * 60,
  )

  readonly overallRating = signal(0)
  readonly overallNotes = signal<string | null>(null)
  readonly keybindings = signal<ExecutionKeybindings>(DEFAULT_KEYBINDINGS)
  readonly showRatingRequired = signal(false)
  readonly fretboardCompleted = signal(false)

  readonly nextExercise = computed<PlannedExercise | null>(() => {
    const p = this.practice()
    if (!p) return null
    const cur = this.currentExercise()
    if (!cur) return null
    const idx = p.plannedExercises.indexOf(cur)
    return p.plannedExercises[idx + 1] ?? null
  })

  readonly pendingCount = computed<number>(
    () => this.practice()?.plannedExercises.filter((pe) => pe.state === 'pending').length ?? 0,
  )

  get criteriaMetBool(): boolean {
    return this.criteriaMet() === true
  }
  set criteriaMetBool(v: boolean) {
    this.criteriaMet.set(v)
  }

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
  private restRef: ReturnType<typeof setInterval> | null = null
  private boundKeydown: ((e: KeyboardEvent) => void) | null = null

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.settingsSvc.get()
      if (settings.keybindings) {
        this.keybindings.set(settings.keybindings)
      }
    } catch {
      // keep defaults
    }

    const id = this.route.snapshot.params['id'] as string
    try {
      const p = await this.practiceSvc.getById(id)
      this.practice.set(p)
      if (p.startedAt) {
        this.elapsedSeconds.set(Math.floor((Date.now() - new Date(p.startedAt).getTime()) / 1000))
      }
      this.loading.set(false)
      void this.loadBookRefs(
        p.plannedExercises.map((pe) => pe.exerciseId).filter((id): id is string => id !== null),
      )
    } catch {
      this.error.set('load-failed')
      this.loading.set(false)
      return
    }

    this.timerRef = setInterval(() => {
      if (this.practice()?.state === 'in_progress') {
        this.elapsedSeconds.update((s) => s + 1)
        // Freeze the per-exercise timer once the exercise's active phase is done
        // (a criterion-owning exercise the user is now rating, not practising).
        if (!this.fretboardCompleted()) {
          this.exerciseElapsedSeconds.update((s) => s + 1)
        }
        this.cdr.markForCheck()
      }
    }, 1000)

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

  ngOnDestroy(): void {
    if (this.timerRef) {
      clearInterval(this.timerRef)
      this.timerRef = null
    }
    if (this.restRef) {
      clearInterval(this.restRef)
      this.restRef = null
    }
    if (this.boundKeydown) {
      document.removeEventListener('keydown', this.boundKeydown)
    }
  }

  async pause(): Promise<void> {
    await this.practiceSvc.pause(this.practice()!.id)
    this.practice.update((p) => (p ? { ...p, state: 'paused' } : p))
  }

  async resume(): Promise<void> {
    await this.practiceSvc.resume(this.practice()!.id)
    this.practice.update((p) => (p ? { ...p, state: 'in_progress' } : p))
  }

  incrementRep(): void {
    this.repCount.update((n) => n + 1)
  }

  resetRep(): void {
    this.repCount.set(0)
  }

  failRep(): void {
    this.repCount.set(0)
  }

  async registerExecution(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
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
        checklistResults:
          pe.snapshotSuccessCriteria?.type === 'checklist' ? this.checklistResults() : null,
      })
      this.practice.set(updated)
      this.resetForm()
      this.exerciseElapsedSeconds.set(0)
      if (this.currentExercise() !== null) {
        this.startRest(30)
      }
    } catch (err) {
      console.error('registerExecution failed', err)
      this.execError.set(this.extractErrorMessage(err))
    }
  }

  private extractErrorMessage(err: unknown): string {
    const e = err as { error?: { error?: string }; message?: string }
    return e?.error?.error ?? e?.message ?? 'No se pudo registrar la ejecución'
  }

  async skipExercise(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
    const updated = await this.practiceSvc.skip(this.practice()!.id, pe.id)
    this.practice.set(updated)
    this.resetForm()
    this.exerciseElapsedSeconds.set(0)
  }

  skipRest(): void {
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

  onFretboardCompleted(met: boolean | null): void {
    this.criteriaMet.set(met)
    this.fretboardCompleted.set(true)
  }

  onSweepCompleted(result: { met: boolean }): void {
    this.criteriaMet.set(result.met)
    this.fretboardCompleted.set(true)
  }

  private async loadSweepDrill(id: string): Promise<void> {
    this.sweepDrillError.set(false)
    this.sweepDrill.set(null)
    try {
      this.sweepDrill.set(await this.sweepDrillSvc.getById(id))
    } catch {
      this.sweepDrillError.set(true)
    }
  }

  private async loadDegreesDrill(id: string): Promise<void> {
    this.degreesDrillError.set(false)
    this.degreesDrill.set(null)
    try {
      this.degreesDrill.set(await this.degreesDrillSvc.getById(id))
    } catch {
      this.degreesDrillError.set(true)
    }
  }

  private async loadSrScale(id: string): Promise<void> {
    this.srScaleError.set(false)
    this.srScale.set(null)
    try {
      this.srScale.set(await this.scaleSvc.getById(id))
    } catch {
      this.srScaleError.set(true)
    }
  }

  private async loadStrummingPattern(id: string): Promise<void> {
    this.strummingPattern.set(null)
    try {
      this.strummingPattern.set(await this.strummingSvc.getById(id))
    } catch {
      this.strummingPattern.set(null)
    }
  }

  private adaptEmbeddedStrumming(payload: Record<string, unknown>): StrummingPattern {
    return {
      id: '',
      name: '',
      timeSignature: (payload['timeSignature'] as string) ?? '4/4',
      subdivision: (payload['subdivision'] as string) ?? 'eighth',
      bars: (payload['bars'] as number) ?? 1,
      generationMode: (payload['generationMode'] as string) ?? 'fixed',
      pattern: (payload['pattern'] as StrummingPattern['pattern']) ?? [],
      randomConstraints: (payload['randomConstraints'] as Record<string, unknown> | null) ?? null,
      createdAt: '',
      updatedAt: '',
    }
  }

  hasTypeContent(_pe: PlannedExercise): boolean {
    return false
  }

  onChecklistResult(event: {
    checklistResults: { text: string; met: boolean }[]
    criteriaMet: boolean
  }): void {
    this.criteriaMet.set(event.criteriaMet)
    this.checklistResults.set(event.checklistResults)
  }

  private resolveCriteriaMet(pe: PlannedExercise): boolean | null {
    if (
      pe.snapshotExerciseType === 'fretboard_notes' ||
      pe.snapshotExerciseType === 'fretboard_sweep' ||
      pe.snapshotExerciseType === 'chord_changes' ||
      pe.snapshotExerciseType === 'chord_progression' ||
      pe.snapshotExerciseType === 'degree_changes' ||
      pe.snapshotExerciseType === 'sight_reading'
    ) {
      return this.criteriaMet()
    }
    const c = pe.snapshotSuccessCriteria
    if (!c) return null
    switch (c.type) {
      case 'free':
        return this.criteriaMet()
      case 'bpm_target':
        return this.actualBpm() !== null && c.bpm !== undefined ? this.actualBpm()! >= c.bpm : null
      case 'repetitions':
      case 'consecutive_repetitions':
        return this.criterionReached()
      case 'checklist':
        return this.criteriaMet()
    }
  }

  private startRest(durationSeconds: number): void {
    this.restTotal.set(durationSeconds)
    this.restCountdown.set(durationSeconds)
    this.restRef = setInterval(() => {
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
    this.rating.set(0)
    this.execError.set(null)
    this.actualBpm.set(null)
    this.criteriaMet.set(null)
    this.checklistResults.set(null)
    this.execNotes.set(null)
    this.repCount.set(0)
    this.showRatingRequired.set(false)
    this.fretboardCompleted.set(false)
  }

  private onKeydown(e: KeyboardEvent): void {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      (e.target instanceof HTMLElement && e.target.isContentEditable)
    )
      return
    const kb = this.keybindings()

    const matchKey = (key: string): boolean => {
      if (key === 'Space') return e.key === ' '
      return e.key.toLowerCase() === key.toLowerCase()
    }

    if (matchKey(kb.increment)) {
      e.preventDefault()
      this.incrementRep()
      this.cdr.markForCheck()
    } else if (matchKey(kb.reset)) {
      e.preventDefault()
      this.resetRep()
      this.cdr.markForCheck()
    } else if (matchKey(kb.fail)) {
      e.preventDefault()
      this.failRep()
      this.cdr.markForCheck()
    } else if (matchKey(kb.register)) {
      e.preventDefault()
      void this.registerExecution()
    } else if (matchKey(kb.skip)) {
      e.preventDefault()
      void this.skipExercise()
    }
  }
}
