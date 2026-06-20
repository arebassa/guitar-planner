import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-list',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    @if (exercises.length === 0) {
      <p>{{ 'exercise.empty' | translate }}</p>
    } @else {
      <ul>
        @for (ex of exercises; track ex.id) {
          <li>
            <strong>{{ ex.name }}</strong>
            <span> — {{ 'exercise.difficulty' | translate }}: {{ ex.difficulty }}/5</span>
            @if (ex.favorite) {
              <span> ★</span>
            }
            <span> [{{ ex.categories[0]?.name }}]</span>
            <button (click)="selected.emit(ex)">{{ 'exercise.detail' | translate }}</button>
            <button (click)="duplicated.emit(ex.id)">{{ 'exercise.duplicate' | translate }}</button>
            @if (!ex.archived) {
              <button (click)="archived.emit(ex.id)">{{ 'exercise.archive' | translate }}</button>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class ExerciseListComponent {
  @Input() exercises: Exercise[] = []
  @Output() selected = new EventEmitter<Exercise>()
  @Output() archived = new EventEmitter<string>()
  @Output() duplicated = new EventEmitter<string>()
}
