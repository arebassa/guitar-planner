import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-list',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .exercise-list {
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .exercise-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        background: var(--bg-card);
        border-bottom: 1px solid var(--border);
        padding: 14px 16px;
      }

      .exercise-row:last-child {
        border-bottom: none;
      }

      .exercise-name {
        font-weight: 700;
        color: var(--text);
        flex: 1 1 auto;
        min-width: 140px;
      }

      .stars {
        color: var(--warning);
        letter-spacing: 1px;
        font-size: 0.95rem;
        white-space: nowrap;
      }

      .star-empty {
        opacity: 0.25;
      }

      .favorite-star {
        color: var(--warning);
        font-size: 1.1rem;
      }

      .actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin-left: auto;
      }
    `,
  ],
  template: `
    @if (exercises.length === 0) {
      <div class="empty-state">
        <p>{{ 'exercise.empty' | translate }}</p>
      </div>
    } @else {
      <ul class="exercise-list">
        @for (ex of exercises; track ex.id) {
          <li class="exercise-row">
            <span class="exercise-name">{{ ex.name }}</span>

            <span class="stars" [attr.aria-label]="ex.difficulty + '/5'">
              @for (i of [1, 2, 3, 4, 5]; track i) {
                <span [class.star-empty]="i > ex.difficulty">★</span>
              }
            </span>

            @if (ex.favorite) {
              <span class="favorite-star" [title]="'exercise.favorite' | translate">★</span>
            }

            @if (ex.categories[0]?.name) {
              <span class="badge badge-neutral">{{ ex.categories[0].name }}</span>
            }

            <div class="actions">
              <button class="btn btn-ghost btn-sm" (click)="selected.emit(ex)">
                {{ 'exercise.detail' | translate }}
              </button>
              <button class="btn btn-ghost btn-sm" (click)="duplicated.emit(ex.id)">
                {{ 'exercise.duplicate' | translate }}
              </button>
              @if (!ex.archived) {
                <button class="btn btn-danger btn-sm" (click)="archived.emit(ex.id)">
                  {{ 'exercise.archive' | translate }}
                </button>
              }
            </div>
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
