import { Component, OnInit, inject, signal } from '@angular/core'
import { NgComponentOutlet } from '@angular/common'
import { ActivatedRoute } from '@angular/router'
import { ExerciseService } from '../../application/exercise.service'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import type { Exercise } from '../../domain/exercise'
import type { Type } from '@angular/core'

@Component({
  selector: 'app-exercise-print',
  standalone: true,
  imports: [NgComponentOutlet],
  styles: [
    `
      :host {
        display: block;
        padding: 32px;
        font-family: var(--font-sans, sans-serif);
      }
      .print-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0 0 8px 0;
      }
      .print-meta {
        font-size: 0.9rem;
        color: var(--text-color-secondary);
      }
    `,
  ],
  template: `
    @if (exercise()) {
      <div class="print-shell">
        <h1 class="print-title">{{ exercise()!.name }}</h1>
        <div class="print-meta">{{ exercise()!.type }}</div>
        @if (pdfComponent()) {
          <ng-container
            [ngComponentOutlet]="pdfComponent()!"
            [ngComponentOutletInputs]="{ payload: exercise()!.payload ?? {} }"
          />
        }
      </div>
    } @else if (error()) {
      <p>{{ error() }}</p>
    } @else {
      <p>Loading…</p>
    }
  `,
})
export class ExercisePrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly exerciseSvc = inject(ExerciseService)
  readonly registry = inject(ExerciseTypeRegistryService)

  exercise = signal<Exercise | null>(null)
  error = signal<string | null>(null)
  pdfComponent = signal<Type<unknown> | null>(null)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? ''
    try {
      const ex = await this.exerciseSvc.getOne(id)
      this.exercise.set(ex)
      const plugin = this.registry.resolve(ex.type)
      this.pdfComponent.set(plugin?.pdfComponent ?? null)
    } catch {
      this.error.set('Exercise not found')
    }
  }
}
