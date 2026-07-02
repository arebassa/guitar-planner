import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  effect,
  input,
  output,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputNumber } from 'primeng/inputnumber'
import { PracticeService } from '../../application/practice.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { DEFAULT_KEYBINDINGS, type ExecutionKeybindings } from '../../domain/user-settings'
import type { Practice, PlannedExercise, SuccessCriterionPayload } from '../../domain/practice'
import { CriterionFreeComponent } from '../shared/criterion-free.component'
import { CriterionBpmTargetComponent } from '../shared/criterion-bpm-target.component'
import { CriterionCounterComponent } from '../shared/criterion-counter.component'
import { CriterionConsecutiveComponent } from '../shared/criterion-consecutive.component'
import { NgComponentOutlet } from '@angular/common'
import { FretboardNotesExecutionComponent } from '../exercises/fretboard-notes-execution.component'
import { FretboardSweepExecutionComponent } from '../exercise-types/fretboard-sweep-execution.component'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import { SweepDrillService } from '../../application/sweep-drill.service'
import type { SweepDrill } from '../../domain/sweep-drill'

@Component({
  selector: 'app-practice-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    NgComponentOutlet,
    InputNumber,
    CriterionFreeComponent,
    CriterionBpmTargetComponent,
    CriterionCounterComponent,
    CriterionConsecutiveComponent,
    FretboardNotesExecutionComponent,
    FretboardSweepExecutionComponent,
  ],
  styles: [
    `
      .criterion-section {
        padding: 16px 0;
        border-top: 1px solid var(--surface-border);
        margin-top: 12px;
      }
      .criterion-title {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin-bottom: 12px;
      }
    `,
  ],
  template: `
    <div class="execution-screen">
      <div class="execution-header">
        <h2>{{ 'execution.title' | translate }}</h2>

        <div class="timer-block">
          <span class="timer">{{ formattedElapsed() }}</span>
          @if (practice().state === 'in_progress') {
            <button (click)="pause()">{{ 'execution.pause' | translate }}</button>
          } @else if (practice().state === 'paused') {
            <button (click)="resume()">{{ 'execution.resume' | translate }}</button>
          }
          <button (click)="finish()">{{ 'execution.finish' | translate }}</button>
        </div>

        <div class="progress">
          {{ doneCount() }} / {{ practice().plannedExercises.length }}
          {{ 'execution.exercises_done' | translate }}
        </div>
      </div>

      @if (practice().state === 'paused') {
        <div class="paused-banner">⏸ {{ 'execution.paused' | translate }}</div>
      }

      @if (restCountdown() > 0) {
        <div class="rest-card">
          <strong>{{ 'execution.rest' | translate }}</strong>
          <span class="rest-timer">{{ restCountdown() }}s</span>
          <button (click)="skipRest()">{{ 'execution.skip_rest' | translate }}</button>
        </div>
      } @else if (currentExercise()) {
        <!-- Fretboard notes type: interactive execution component -->
        @if (currentExercise()!.snapshotExerciseType === 'fretboard_notes') {
          <div class="exercise-card">
            <h3>{{ currentExercise()!.snapshotExerciseName }}</h3>
            @if (currentExerciseScreenComponent()) {
              <div style="margin-bottom: 12px;">
                <ng-container
                  [ngComponentOutlet]="currentExerciseScreenComponent()!"
                  [ngComponentOutletInputs]="{ payload: currentExercise()!.snapshotPayload ?? {} }"
                />
              </div>
            }
            <app-fretboard-notes-execution
              [payload]="$any(currentExercise()!.snapshotPayload)"
              [successCriteria]="currentExercise()!.snapshotSuccessCriteria"
              (completed)="onFretboardCompleted($event)"
            />
          </div>
        } @else if (currentExercise()!.snapshotExerciseType === 'fretboard_sweep') {
          <div class="exercise-card">
            <h3>{{ currentExercise()!.snapshotExerciseName }}</h3>
            @if (sweepDrillError()) {
              <p style="color: var(--red-400)">
                {{ 'fretboard_sweep.execution.drill_load_error' | translate }}
              </p>
            } @else if (sweepDrill(); as drill) {
              <app-fretboard-sweep-execution
                [payload]="$any(currentExercise()!.snapshotPayload)"
                [drill]="drill"
                [successCriterion]="currentExercise()!.snapshotSuccessCriteria ?? defaultCriterion"
                [keybindings]="keybindings()"
                (criterionResult)="onSweepCompleted($event)"
              />
            } @else {
              <p>{{ 'common.loading' | translate }}</p>
            }
          </div>
        } @else {
          <div class="exercise-card">
            <h3>{{ currentExercise()!.snapshotExerciseName }}</h3>
            @if (currentExercise()!.snapshotVariationName) {
              <p class="variation">{{ currentExercise()!.snapshotVariationName }}</p>
            }
            <p>
              {{ 'execution.difficulty' | translate }}:
              {{ currentExercise()!.snapshotDifficulty }}/5
              @if (currentExercise()!.snapshotBpm) {
                — {{ currentExercise()!.snapshotBpm }} BPM
              }
              — {{ currentExercise()!.plannedDurationMinutes }} {{ 'execution.min' | translate }}
            </p>

            @if (currentExercise()!.snapshotSuccessCriteria) {
              <div class="criterion-section">
                <h3 class="criterion-title">{{ 'execution.criterion.title' | translate }}</h3>

                @switch (currentExercise()!.snapshotSuccessCriteria!.type) {
                  @case ('free') {
                    <app-criterion-free
                      [criterion]="currentExercise()!.snapshotSuccessCriteria!"
                      (criteriaMetChange)="criteriaMet.set($event)"
                    />
                  }
                  @case ('bpm_target') {
                    <app-criterion-bpm-target
                      [criterion]="currentExercise()!.snapshotSuccessCriteria!"
                      [actualBpm]="actualBpm"
                    />
                  }
                  @case ('repetitions') {
                    <app-criterion-counter
                      [criterion]="currentExercise()!.snapshotSuccessCriteria!"
                      [keybindings]="keybindings()"
                      (reachedChange)="onCounterReached($event)"
                    />
                  }
                  @case ('consecutive_repetitions') {
                    <app-criterion-consecutive
                      [criterion]="currentExercise()!.snapshotSuccessCriteria!"
                      [keybindings]="keybindings()"
                      (reachedChange)="onCounterReached($event)"
                    />
                  }
                }
              </div>
            }

            <div class="execution-form">
              <label>
                {{ 'execution.rating' | translate }} *
                <div class="star-row">
                  @for (star of [1, 2, 3, 4, 5]; track star) {
                    <button [class.selected]="rating() >= star" (click)="rating.set(star)">
                      ★
                    </button>
                  }
                </div>
              </label>

              @if (currentExercise()!.snapshotBpm || currentExercise()!.snapshotVariationBpm) {
                <label>
                  {{ 'execution.actual_bpm' | translate }}
                  <p-inputnumber
                    [(ngModel)]="actualBpm"
                    name="actualBpm"
                    [showButtons]="true"
                    buttonLayout="horizontal"
                    [step]="5"
                    [min]="20"
                    [max]="400"
                    incrementButtonIcon="pi pi-plus"
                    decrementButtonIcon="pi pi-minus"
                  />
                </label>
              }

              <label>
                {{ 'execution.notes' | translate }}
                <input type="text" [(ngModel)]="execNotes" />
              </label>
            </div>

            <div class="action-buttons">
              <button [disabled]="rating() === 0" (click)="executeExercise()">
                {{ 'execution.execute' | translate }}
              </button>
              <button (click)="skipExercise()">{{ 'execution.skip' | translate }}</button>
            </div>
          </div>
        }
        <!-- end @else fretboard_notes -->
      } @else {
        <div class="all-done">
          <p>{{ 'execution.all_done' | translate }}</p>
          <button (click)="finish()">{{ 'execution.complete' | translate }}</button>
        </div>
      }

      <div class="exercise-list">
        @for (pe of practice().plannedExercises; track pe.id) {
          <div [class]="'pe-row pe-' + pe.state">
            <span>{{ pe.snapshotExerciseName }}</span>
            <span class="pe-state">{{ 'execution.state.' + pe.state | translate }}</span>
            @if (pe.execution) {
              <span>★{{ pe.execution.rating }}</span>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class PracticeExecutionComponent implements OnInit, OnDestroy {
  readonly practiceInput = input.required<Practice>({ alias: 'practice' })
  readonly done = output<void>()

  private readonly svc = inject(PracticeService)
  private readonly settingsSvc = inject(UserSettingsService)
  private readonly registry = inject(ExerciseTypeRegistryService)
  private readonly sweepDrillService = inject(SweepDrillService)

  practice = signal<Practice>(null!)
  rating = signal(0)
  actualBpm: number | null = null
  criteriaMet = signal<boolean | null>(null)
  execNotes: string | null = null
  counterReached = signal(false)
  elapsedSeconds = signal(0)
  restCountdown = signal(0)
  keybindings = signal<ExecutionKeybindings>(DEFAULT_KEYBINDINGS)

  readonly sweepDrill = signal<SweepDrill | null>(null)
  readonly sweepDrillError = signal(false)
  readonly defaultCriterion: SuccessCriterionPayload = { version: 1, type: 'free' }
  private loadedSweepDrillId: string | null = null

  private timerRef: ReturnType<typeof setInterval> | null = null
  private restRef: ReturnType<typeof setInterval> | null = null
  private startedAt = Date.now()

  constructor() {
    // Load the referenced SweepDrill whenever the active exercise is a
    // fretboard_sweep, so the execution component receives it as an input.
    effect(() => {
      const p = this.practice()
      if (!p) return
      const pe = this.currentExercise()
      if (pe?.snapshotExerciseType !== 'fretboard_sweep') return
      const payload = pe.snapshotPayload as { sweepDrillId?: string } | null
      const id = payload?.sweepDrillId ?? null
      if (id && id !== this.loadedSweepDrillId) {
        this.loadedSweepDrillId = id
        void this.loadSweepDrill(id)
      }
    })
  }

  readonly currentExercise = computed<PlannedExercise | null>(() => {
    return this.practice().plannedExercises.find((pe) => pe.state === 'pending') ?? null
  })

  readonly currentExerciseScreenComponent = computed<import('@angular/core').Type<unknown> | null>(
    () => {
      const type = this.currentExercise()?.snapshotExerciseType
      if (!type) return null
      return this.registry.resolve(type)?.screenComponent ?? null
    },
  )

  readonly doneCount = computed(
    () => this.practice().plannedExercises.filter((pe) => pe.state !== 'pending').length,
  )

  readonly formattedElapsed = computed(() => {
    const s = this.elapsedSeconds()
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  })

  async ngOnInit(): Promise<void> {
    this.practice.set(this.practiceInput())
    if (this.practice().startedAt) {
      this.startedAt = new Date(this.practice().startedAt!).getTime()
      this.elapsedSeconds.set(Math.floor((Date.now() - this.startedAt) / 1000))
    }
    this.startTimer()

    try {
      const settings = await this.settingsSvc.get()
      if (settings.keybindings) {
        this.keybindings.set(settings.keybindings)
      }
    } catch {
      // keep defaults
    }
  }

  ngOnDestroy(): void {
    this.stopTimer()
    this.stopRest()
  }

  onCounterReached(reached: boolean): void {
    this.counterReached.set(reached)
  }

  async onFretboardCompleted(criteriaMet: boolean | null): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
    const updated = await this.svc.execute(this.practice().id, pe.id, {
      rating: 3,
      actualBpm: null,
      criteriaMet,
      notes: null,
    })
    this.practice.set(updated)
    this.resetForm()
    this.checkAndStartRest()
  }

  async onSweepCompleted(result: { met: boolean }): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
    const updated = await this.svc.execute(this.practice().id, pe.id, {
      rating: 3,
      actualBpm: null,
      criteriaMet: result.met,
      notes: null,
    })
    this.practice.set(updated)
    this.resetForm()
    this.checkAndStartRest()
  }

  private async loadSweepDrill(id: string): Promise<void> {
    this.sweepDrillError.set(false)
    this.sweepDrill.set(null)
    try {
      this.sweepDrill.set(await this.sweepDrillService.getById(id))
    } catch {
      this.sweepDrillError.set(true)
    }
  }

  async pause(): Promise<void> {
    await this.svc.pause(this.practice().id)
    this.stopTimer()
    this.practice.update((p) => ({ ...p, state: 'paused' }))
  }

  async resume(): Promise<void> {
    await this.svc.resume(this.practice().id)
    this.startTimer()
    this.practice.update((p) => ({ ...p, state: 'in_progress' }))
  }

  async finish(): Promise<void> {
    const updated = await this.svc.complete(this.practice().id)
    this.stopTimer()
    this.practice.set(updated)
    this.done.emit()
  }

  async executeExercise(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe || this.rating() === 0) return
    const updated = await this.svc.execute(this.practice().id, pe.id, {
      rating: this.rating(),
      actualBpm: this.actualBpm,
      criteriaMet: this.resolveCriteriaMet(pe),
      notes: this.execNotes,
    })
    this.practice.set(updated)
    this.resetForm()
    this.checkAndStartRest()
  }

  async skipExercise(): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
    const updated = await this.svc.skip(this.practice().id, pe.id)
    this.practice.set(updated)
    this.resetForm()
  }

  skipRest(): void {
    this.stopRest()
    this.restCountdown.set(0)
    void this.svc.endRest(this.practice().id, true)
  }

  private resolveCriteriaMet(pe: PlannedExercise): boolean | null {
    const c = pe.snapshotSuccessCriteria
    if (!c) return null
    switch (c.type) {
      case 'free':
        return this.criteriaMet()
      case 'bpm_target':
        return this.actualBpm !== null && c.bpm !== undefined ? this.actualBpm >= c.bpm : null
      case 'repetitions':
      case 'consecutive_repetitions':
        return this.counterReached()
      case 'checklist':
        return this.criteriaMet()
    }
  }

  private startTimer(): void {
    this.timerRef = setInterval(() => {
      if (this.practice().state === 'in_progress') {
        this.elapsedSeconds.update((s) => s + 1)
      }
    }, 1000)
  }

  private stopTimer(): void {
    if (this.timerRef) {
      clearInterval(this.timerRef)
      this.timerRef = null
    }
  }

  private checkAndStartRest(): void {
    const hasMore = this.currentExercise() !== null
    if (hasMore) {
      const restSecs = 30
      this.restCountdown.set(restSecs)
      this.restRef = setInterval(() => {
        this.restCountdown.update((n) => {
          if (n <= 1) {
            this.stopRest()
            void this.svc.endRest(this.practice().id, false)
            return 0
          }
          return n - 1
        })
      }, 1000)
    }
  }

  private stopRest(): void {
    if (this.restRef) {
      clearInterval(this.restRef)
      this.restRef = null
    }
  }

  private resetForm(): void {
    this.rating.set(0)
    this.actualBpm = null
    this.criteriaMet.set(null)
    this.execNotes = null
    this.counterReached.set(false)
  }
}
