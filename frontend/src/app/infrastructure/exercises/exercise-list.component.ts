import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercise-list',
  standalone: true,
  imports: [TranslatePipe, Button, Tag],
  styles: [
    `
      .card-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .exercise-card {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        overflow: hidden;
      }

      .exercise-card.archived {
        opacity: 0.55;
      }

      .exercise-card__row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }

      .exercise-name {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .favorite-icon {
        color: var(--primary-color);
        font-size: 13px;
        flex-shrink: 0;
      }

      .exercise-card__meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }

      .difficulty-stars {
        font-size: 13px;
      }

      .star-on {
        color: var(--text-color-secondary);
      }

      .star-off {
        color: var(--surface-border);
      }

      .exercise-card__body {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .exercise-card__name {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .exercise-card__categories {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .category-chip {
        font-size: 11px;
        color: var(--text-color-secondary);
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
        border-radius: 10px;
        padding: 1px 8px;
        white-space: nowrap;
      }

      .exercise-card__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }

      @media (max-width: 767px) {
        .exercise-card__meta {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="card-list">
      @for (ex of exercises; track ex.id) {
        <div class="exercise-card" [class.archived]="ex.archived">
          <div class="exercise-card__row">
            <div class="exercise-card__body">
              <div class="exercise-card__name">
                <span class="exercise-name">{{ ex.name }}</span>
                @if (ex.favorite) {
                  <i class="pi pi-star-fill favorite-icon"></i>
                }
              </div>
              @if (ex.categories.length > 0) {
                <div class="exercise-card__categories">
                  @for (cat of ex.categories; track cat.id) {
                    <span class="category-chip">{{ cat.name }}</span>
                  }
                </div>
              }
            </div>
            <div class="exercise-card__meta">
              <p-tag [value]="'exercise.type_' + ex.type | translate" severity="secondary" />
              <div class="difficulty-stars">
                @for (i of [1, 2, 3, 4, 5]; track i) {
                  <span [class.star-on]="i <= ex.difficulty" [class.star-off]="i > ex.difficulty"
                    >★</span
                  >
                }
              </div>
            </div>
            <div class="exercise-card__actions" (click)="$event.stopPropagation()">
              <p-button
                [text]="true"
                icon="pi pi-eye"
                [ariaLabel]="'exercise.detail' | translate"
                (onClick)="selected.emit(ex)"
              />
              <p-button
                [text]="true"
                icon="pi pi-pencil"
                [ariaLabel]="'exercise.edit_btn' | translate"
                (onClick)="editRequested.emit(ex)"
              />
              <p-button
                [text]="true"
                icon="pi pi-copy"
                [ariaLabel]="'exercise.duplicate' | translate"
                (onClick)="duplicated.emit(ex.id)"
              />
              @if (!ex.archived) {
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-inbox"
                  [ariaLabel]="'exercise.archive' | translate"
                  (onClick)="archived.emit(ex.id)"
                />
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ExerciseListComponent {
  @Input() exercises: Exercise[] = []
  @Output() selected = new EventEmitter<Exercise>()
  @Output() editRequested = new EventEmitter<Exercise>()
  @Output() archived = new EventEmitter<string>()
  @Output() duplicated = new EventEmitter<string>()
}
