import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-detail',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <div>
      <h3>{{ exercise.name }}</h3>
      <p>{{ 'exercise.difficulty' | translate }}: {{ exercise.difficulty }}/5</p>
      @if (exercise.description) {
        <p>{{ exercise.description }}</p>
      }
      @if (exercise.bpm) {
        <p>{{ 'exercise.bpm' | translate }}: {{ exercise.bpm }}</p>
      }
      @if (exercise.manualPriority) {
        <p>
          {{ 'exercise.manual_priority' | translate }}:
          {{ 'exercise.priority_' + exercise.manualPriority | translate }}
        </p>
      }
      <p>{{ 'exercise.favorite' | translate }}: {{ exercise.favorite ? '★' : '—' }}</p>
      <p>
        {{ 'exercise.categories' | translate }}:
        {{ exercise.categories.map((c) => c.name).join(', ') }}
      </p>
      @if (exercise.notes) {
        <p>{{ 'exercise.notes' | translate }}: {{ exercise.notes }}</p>
      }
      <button (click)="closed.emit()">{{ 'exercise.close' | translate }}</button>
    </div>
  `,
})
export class ExerciseDetailComponent {
  @Input() exercise!: Exercise
  @Output() closed = new EventEmitter<void>()
}
