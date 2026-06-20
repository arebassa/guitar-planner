// PROTOTYPE — "What should the execution screen look like?"
// Three variants switchable with ?variant=A|B|C in the URL.
// Delete this file and the three variant files once a winner is chosen.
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
import { PracticeService } from '../../application/practice.service'
import { PrototypeSwitcherComponent } from '../prototype-switcher.component'
import { ExecVariantAComponent } from './practice-execution-variant-a.component'
import { ExecVariantBComponent } from './practice-execution-variant-b.component'
import { ExecVariantCComponent } from './practice-execution-variant-c.component'
import type { Practice, PlannedExercise } from '../../domain/practice'

const VARIANTS = ['A', 'B', 'C']
const VARIANT_NAMES: Record<string, string> = {
  A: 'Focus Mode',
  B: 'Coach Panel',
  C: 'Stepper',
}

@Component({
  selector: 'app-practice-execution-prototype',
  standalone: true,
  imports: [
    PrototypeSwitcherComponent,
    ExecVariantAComponent,
    ExecVariantBComponent,
    ExecVariantCComponent,
  ],
  template: `
    @if (variant === 'A') {
      <app-exec-variant-a
        [practice]="practice()"
        [elapsed]="formattedElapsed()"
        [restSecs]="restCountdown()"
        [doneCount]="doneCount()"
        [current]="currentExercise()"
        (pause)="pause()"
        (resume)="resume()"
        (finish)="finish()"
        (execute)="onExecute($event)"
        (skip)="onSkip($event)"
        (skipRest)="skipRest()"
      />
    } @else if (variant === 'B') {
      <app-exec-variant-b
        [practice]="practice()"
        [elapsed]="formattedElapsed()"
        [restSecs]="restCountdown()"
        [doneCount]="doneCount()"
        [current]="currentExercise()"
        (pause)="pause()"
        (resume)="resume()"
        (finish)="finish()"
        (execute)="onExecute($event)"
        (skip)="onSkip($event)"
        (skipRest)="skipRest()"
      />
    } @else {
      <app-exec-variant-c
        [practice]="practice()"
        [elapsed]="formattedElapsed()"
        [restSecs]="restCountdown()"
        [doneCount]="doneCount()"
        [current]="currentExercise()"
        (pause)="pause()"
        (resume)="resume()"
        (finish)="finish()"
        (execute)="onExecute($event)"
        (skip)="onSkip($event)"
        (skipRest)="skipRest()"
      />
    }

    <app-prototype-switcher [variants]="VARIANTS" [names]="VARIANT_NAMES" [current]="variant" />
  `,
})
export class PracticeExecutionPrototypeComponent implements OnInit, OnDestroy {
  readonly practiceInput = input.required<Practice>({ alias: 'practice' })
  readonly done = output<void>()

  private readonly svc = inject(PracticeService)

  protected readonly VARIANTS = VARIANTS
  protected readonly VARIANT_NAMES = VARIANT_NAMES
  protected readonly variant = new URLSearchParams(window.location.search).get('variant') ?? 'A'

  practice = signal<Practice>(null!)
  elapsedSeconds = signal(0)
  restCountdown = signal(0)

  private timerRef: ReturnType<typeof setInterval> | null = null
  private restRef: ReturnType<typeof setInterval> | null = null

  readonly currentExercise = computed<PlannedExercise | null>(
    () => this.practice().plannedExercises.find((pe) => pe.state === 'pending') ?? null,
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

  ngOnInit(): void {
    this.practice.set(this.practiceInput())
    sessionStorage.setItem('protoActivePractice', JSON.stringify(this.practiceInput()))
    if (this.practice().startedAt) {
      this.elapsedSeconds.set(
        Math.floor((Date.now() - new Date(this.practice().startedAt!).getTime()) / 1000),
      )
    }
    this.timerRef = setInterval(() => {
      if (this.practice().state === 'in_progress') this.elapsedSeconds.update((s) => s + 1)
    }, 1000)
  }

  ngOnDestroy(): void {
    if (this.timerRef) clearInterval(this.timerRef)
    if (this.restRef) clearInterval(this.restRef)
  }

  async pause(): Promise<void> {
    await this.svc.pause(this.practice().id)
    this.practice.update((p) => ({ ...p, state: 'paused' }))
  }

  async resume(): Promise<void> {
    await this.svc.resume(this.practice().id)
    this.practice.update((p) => ({ ...p, state: 'in_progress' }))
  }

  async finish(): Promise<void> {
    const updated = await this.svc.complete(this.practice().id)
    if (this.timerRef) clearInterval(this.timerRef)
    this.practice.set(updated)
    this.done.emit()
  }

  async onExecute(data: {
    rating: number
    bpm: number | null
    criterionMet: boolean | null
  }): Promise<void> {
    const pe = this.currentExercise()
    if (!pe) return
    const updated = await this.svc.execute(this.practice().id, pe.id, {
      rating: data.rating,
      actualBpm: data.bpm,
      criteriaMet: data.criterionMet,
    })
    this.practice.set(updated)
    sessionStorage.setItem('protoActivePractice', JSON.stringify(updated))
    if (this.currentExercise()) {
      this.restCountdown.set(30)
      this.restRef = setInterval(() => {
        this.restCountdown.update((n) => {
          if (n <= 1) {
            clearInterval(this.restRef!)
            void this.svc.endRest(this.practice().id, false)
            return 0
          }
          return n - 1
        })
      }, 1000)
    }
  }

  async onSkip(pexId: string): Promise<void> {
    const updated = await this.svc.skip(this.practice().id, pexId)
    this.practice.set(updated)
  }

  skipRest(): void {
    if (this.restRef) clearInterval(this.restRef)
    this.restCountdown.set(0)
    void this.svc.endRest(this.practice().id, true)
  }
}
