import { Component, EventEmitter, Input, Output } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Dialog } from 'primeng/dialog'

interface ExerciseTypeOption {
  type: string
  icon: string
  labelKey: string
  descKey: string
}

const EXERCISE_TYPES: ExerciseTypeOption[] = [
  {
    type: 'free',
    icon: 'pi pi-pencil',
    labelKey: 'exercise.type_free',
    descKey: 'exercise.type_desc_free',
  },
  {
    type: 'strumming',
    icon: 'pi pi-wave-pulse',
    labelKey: 'exercise.type_strumming',
    descKey: 'exercise.type_desc_strumming',
  },
  {
    type: 'chord_changes',
    icon: 'pi pi-arrows-h',
    labelKey: 'exercise.type_chord_changes',
    descKey: 'exercise.type_desc_chord_changes',
  },
  {
    type: 'chord_progression',
    icon: 'pi pi-list',
    labelKey: 'exercise.type_chord_progression',
    descKey: 'exercise.type_desc_chord_progression',
  },
  {
    type: 'scales',
    icon: 'pi pi-sort-alt',
    labelKey: 'exercise.type_scales',
    descKey: 'exercise.type_desc_scales',
  },
  {
    type: 'repertoire',
    icon: 'pi pi-book',
    labelKey: 'exercise.type_repertoire',
    descKey: 'exercise.type_desc_repertoire',
  },
  {
    type: 'fretboard_notes',
    icon: 'pi pi-map',
    labelKey: 'exercise.type_fretboard_notes',
    descKey: 'exercise.type_desc_fretboard_notes',
  },
  {
    type: 'fretboard_sweep',
    icon: 'pi pi-arrows-v',
    labelKey: 'exercise.type_fretboard_sweep',
    descKey: 'exercise.type_desc_fretboard_sweep',
  },
  {
    type: 'degree_changes',
    icon: 'pi pi-sitemap',
    labelKey: 'exercise.type_degree_changes',
    descKey: 'exercise.type_desc_degree_changes',
  },
  {
    type: 'sight_reading',
    icon: 'pi pi-align-left',
    labelKey: 'exercise.type_sight_reading',
    descKey: 'exercise.type_desc_sight_reading',
  },
  {
    type: 'guitar_pro',
    icon: 'pi pi-file',
    labelKey: 'exercise.type_guitar_pro',
    descKey: 'exercise.type_desc_guitar_pro',
  },
  {
    type: 'spiderwalk',
    icon: 'pi pi-directions',
    labelKey: 'exercise.type_spiderwalk',
    descKey: 'exercise.type_desc_spiderwalk',
  },
  {
    type: 'looper',
    icon: 'pi pi-replay',
    labelKey: 'exercise.type_looper',
    descKey: 'exercise.type_desc_looper',
  },
  {
    type: 'caged',
    icon: 'pi pi-th-large',
    labelKey: 'exercise.type_caged',
    descKey: 'exercise.type_desc_caged',
  },
  {
    type: 'triad_shapes',
    icon: 'pi pi-compass',
    labelKey: 'exercise.type_triad_shapes',
    descKey: 'exercise.type_desc_triad_shapes',
  },
  {
    type: 'triad_changes',
    icon: 'pi pi-sitemap',
    labelKey: 'exercise.type_triad_changes',
    descKey: 'exercise.type_desc_triad_changes',
  },
]

@Component({
  selector: 'app-exercise-type-select-dialog',
  standalone: true,
  imports: [TranslatePipe, Dialog],
  styles: [
    `
      .type-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 12px;
      }

      @media (max-width: 480px) {
        .type-grid {
          grid-template-columns: 1fr;
        }
      }

      .type-card {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s;
      }

      .type-card:hover {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }

      .type-card__icon {
        font-size: 1.5rem;
        color: var(--primary-color);
        flex-shrink: 0;
        margin-top: 2px;
      }

      .type-card__text {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .type-card__name {
        font-weight: 600;
        font-size: 0.95rem;
        color: var(--text-color);
        overflow-wrap: break-word;
      }

      .type-card__desc {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
        line-height: 1.4;
        overflow-wrap: break-word;
      }
    `,
  ],
  template: `
    <p-dialog
      [visible]="visible"
      (visibleChange)="visibleChange.emit($event)"
      [header]="'exercise.select_type_title' | translate"
      [modal]="true"
      [closable]="true"
      [style]="{ width: '560px', maxWidth: '95vw' }"
      [draggable]="false"
    >
      <p style="margin: 0 0 16px; color: var(--text-color-secondary); font-size: 0.9rem;">
        {{ 'exercise.select_type_subtitle' | translate }}
      </p>

      <div class="type-grid">
        @for (opt of types; track opt.type) {
          <button class="type-card" type="button" (click)="select(opt.type)">
            <i [class]="opt.icon + ' type-card__icon'"></i>
            <div class="type-card__text">
              <span class="type-card__name">{{ opt.labelKey | translate }}</span>
              <span class="type-card__desc">{{ opt.descKey | translate }}</span>
            </div>
          </button>
        }
      </div>
    </p-dialog>
  `,
})
export class ExerciseTypeSelectDialogComponent {
  @Input() visible = false
  @Output() visibleChange = new EventEmitter<boolean>()
  @Output() typeSelected = new EventEmitter<string>()

  readonly types = EXERCISE_TYPES

  select(type: string): void {
    this.typeSelected.emit(type)
    this.visibleChange.emit(false)
  }
}
