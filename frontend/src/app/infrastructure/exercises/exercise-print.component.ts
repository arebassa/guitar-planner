import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { ExerciseService } from '../../application/exercise.service'
import { ExerciseTypeRegistryService } from '../exercise-types/exercise-type-registry.service'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-print',
  standalone: true,
  imports: [],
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
        <div class="print-meta">Type: {{ exercise()!.type }}</div>
        <!-- Plugin renderer content goes here (pdf target) -->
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

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? ''
    try {
      const ex = await this.exerciseSvc.getOne(id)
      this.exercise.set(ex)
    } catch {
      this.error.set('Exercise not found')
    }
  }
}
