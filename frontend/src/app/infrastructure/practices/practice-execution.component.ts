import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
  input,
  output,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputNumber } from 'primeng/inputnumber'
import { PracticeService } from '../../application/practice.service'
import type { Practice, PlannedExercise } from '../../domain/practice'

@Component({
  selector: 'app-practice-execution',
  standalone: true,
  imports: [FormsModule, TranslatePipe, InputNumber],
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
        <div class="exercise-card">
          <h3>{{ currentExercise()!.snapshotExerciseName }}</h3>
          @if (currentExercise()!.snapshotVariationName) {
            <p class="variation">{{ currentExercise()!.snapshotVariationName }}</p>
          }
          <p>
            {{ 'execution.difficulty' | translate }}: {{ currentExercise()!.snapshotDifficulty }}/5
            @if (currentExercise()!.snapshotBpm) {
              — {{ currentExercise()!.snapshotBpm }} BPM
            }
            — {{ currentExercise()!.plannedDurationMinutes }} {{ 'execution.min' | translate }}
          </p>
          @if (currentExercise()!.snapshotSuccessCriterion) {
            <p class="criterion">
              <em
                >{{ 'execution.criterion' | translate }}:
                {{ currentExercise()!.snapshotSuccessCriterion }}</em
              >
            </p>
          }

          <div class="counter-widget">
            <button (click)="decrement()">−</button>
            <span class="rep-count">{{ repCount() }}</span>
            <button (click)="increment()">+</button>
            <span>{{ 'execution.reps' | translate }}</span>
          </div>

          <div class="execution-form">
            <label>
              {{ 'execution.rating' | translate }} *
              <div class="star-row">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <button [class.selected]="rating() >= star" (click)="rating.set(star)">★</button>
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

            @if (currentExercise()!.snapshotSuccessCriterion) {
              <label>
                <input type="checkbox" [(ngModel)]="criteriaMet" />
                {{ 'execution.criteria_met' | translate }}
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

  practice = signal<Practice>(null!)
  rating = signal(0)
  actualBpm: number | null = null
  criteriaMet: boolean | null = null
  execNotes: string | null = null
  repCount = signal(0)
  elapsedSeconds = signal(0)
  restCountdown = signal(0)

  private timerRef: ReturnType<typeof setInterval> | null = null
  private restRef: ReturnType<typeof setInterval> | null = null
  private startedAt = Date.now()

  readonly currentExercise = computed<PlannedExercise | null>(() => {
    return this.practice().plannedExercises.find((pe) => pe.state === 'pending') ?? null
  })

  readonly doneCount = computed(
    () => this.practice().plannedExercises.filter((pe) => pe.state !== 'pending').length,
  )

  readonly formattedElapsed = computed(() => {
    const s = this.elapsedSeconds()
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  })

  ngOnInit(): void {
    this.practice.set(this.practiceInput())
    if (this.practice().startedAt) {
      this.startedAt = new Date(this.practice().startedAt!).getTime()
      this.elapsedSeconds.set(Math.floor((Date.now() - this.startedAt) / 1000))
    }
    this.startTimer()
  }

  ngOnDestroy(): void {
    this.stopTimer()
    this.stopRest()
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
      criteriaMet: this.criteriaMet,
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

  increment(): void {
    this.repCount.update((n) => n + 1)
  }

  decrement(): void {
    this.repCount.update((n) => Math.max(0, n - 1))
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
    const template = this.practiceInput()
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
    void template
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
    this.criteriaMet = null
    this.execNotes = null
    this.repCount.set(0)
  }
}
