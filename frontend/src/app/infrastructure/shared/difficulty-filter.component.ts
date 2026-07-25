import { Component, input, output } from '@angular/core'
import { DIFFICULTY_VALUES } from '../../domain/difficulty'

@Component({
  selector: 'app-difficulty-filter',
  standalone: true,
  styles: [
    `
      .difficulty-filter {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .filter-chip {
        height: 28px;
        padding: 0 8px;
        min-width: 32px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .filter-chip:hover:not(.filter-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .filter-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
    `,
  ],
  template: `
    <div class="difficulty-filter">
      @for (d of DIFFICULTY_VALUES; track d) {
        <button
          type="button"
          class="filter-chip"
          [class.filter-chip--active]="selectedDifficulties().has(d)"
          [attr.aria-pressed]="selectedDifficulties().has(d)"
          [attr.aria-label]="d + ' estrellas'"
          (click)="difficultyToggled.emit(d)"
        >
          {{ '★'.repeat(d) }}
        </button>
      }
    </div>
  `,
})
export class DifficultyFilterComponent {
  readonly selectedDifficulties = input.required<Set<number>>()
  readonly difficultyToggled = output<number>()

  readonly DIFFICULTY_VALUES = DIFFICULTY_VALUES
}
