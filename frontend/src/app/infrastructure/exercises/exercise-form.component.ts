import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { CatalogService } from '../../application/catalog.service'
import type { CatalogEntry } from '../../application/catalog.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { CreateExerciseInput } from '../../application/exercise.service'

@Component({
  selector: 'app-exercise-form',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  styles: [
    `
      .form-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text);
        margin: 0 0 20px 0;
      }

      .numeric-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      .repertoire-fieldset {
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 16px;
        margin-top: 4px;
        background: var(--primary-pale);
      }

      .repertoire-fieldset legend {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--primary-dark);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 0 6px;
      }

      .category-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 6px;
      }

      .category-option {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        color: var(--text);
        cursor: pointer;
      }

      .checkbox-field {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        color: var(--text);
        cursor: pointer;
        padding: 8px 0;
      }

      .form-actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
      }
    `,
  ],
  template: `
    <div class="card">
      <h2 class="form-title">{{ 'exercise.new' | translate }}</h2>

      <form (ngSubmit)="submit()">
        <div class="field">
          <label>{{ 'exercise.type' | translate }}</label>
          <select [(ngModel)]="type" name="type" (ngModelChange)="onTypeChange($event)">
            <option value="general">{{ 'exercise.type_general' | translate }}</option>
            <option value="repertoire">{{ 'exercise.type_repertoire' | translate }}</option>
          </select>
        </div>

        <div class="field">
          <label>{{ 'exercise.name' | translate }}</label>
          <input [(ngModel)]="name" name="name" required />
        </div>

        <div class="field">
          <label>{{ 'exercise.description' | translate }}</label>
          <textarea [(ngModel)]="description" name="description"></textarea>
        </div>

        <div class="numeric-grid">
          <div class="field">
            <label>{{ 'exercise.difficulty' | translate }} (1–5)</label>
            <input
              type="number"
              [(ngModel)]="difficulty"
              name="difficulty"
              min="1"
              max="5"
              required
            />
          </div>

          <div class="field">
            <label>{{ 'exercise.bpm' | translate }}</label>
            <input
              type="number"
              [(ngModel)]="bpm"
              name="bpm"
              style="font-family: var(--font-mono)"
            />
          </div>
        </div>

        <div class="field">
          <label>{{ 'exercise.manual_priority' | translate }}</label>
          <select [(ngModel)]="manualPriority" name="manualPriority">
            <option value="">{{ 'exercise.priority_none' | translate }}</option>
            <option value="low">{{ 'exercise.priority_low' | translate }}</option>
            <option value="normal">{{ 'exercise.priority_normal' | translate }}</option>
            <option value="high">{{ 'exercise.priority_high' | translate }}</option>
          </select>
        </div>

        <div class="field">
          <label class="checkbox-field">
            <input type="checkbox" [(ngModel)]="favorite" name="favorite" />
            {{ 'exercise.favorite' | translate }}
          </label>
        </div>

        <div class="field">
          <label>{{ 'exercise.categories' | translate }}</label>
          <div class="category-group">
            @for (cat of flatCategories; track cat.id) {
              <label class="category-option">
                <input
                  type="checkbox"
                  [checked]="selectedCategoryIds.has(cat.id)"
                  (change)="toggleCategory(cat.id)"
                />
                {{ cat.name }}
              </label>
            }
          </div>
        </div>

        <div class="field">
          <label>{{ 'exercise.notes' | translate }}</label>
          <textarea [(ngModel)]="notes" name="notes"></textarea>
        </div>

        @if (type === 'repertoire') {
          <fieldset class="repertoire-fieldset">
            <legend>{{ 'exercise.repertoire_section' | translate }}</legend>

            <div class="field">
              <label>{{ 'exercise.title' | translate }}</label>
              <input [(ngModel)]="title" name="title" />
            </div>

            <div class="field">
              <label>{{ 'exercise.artist_composer' | translate }}</label>
              <input [(ngModel)]="artistComposer" name="artistComposer" />
            </div>

            <div class="field">
              <label>{{ 'exercise.section' | translate }}</label>
              <input [(ngModel)]="section" name="section" />
            </div>

            <div class="field">
              <label>{{ 'exercise.repertoire_status' | translate }}</label>
              <select [(ngModel)]="repertoireStatusKey" name="repertoireStatusKey">
                <option value="">{{ 'exercise.status_none' | translate }}</option>
                @for (s of repertoireStatuses(); track s.key) {
                  <option [value]="s.key">{{ s.i18nKey | translate }}</option>
                }
              </select>
            </div>

            <div class="numeric-grid">
              <div class="field">
                <label>{{ 'exercise.current_bpm' | translate }}</label>
                <input
                  type="number"
                  [(ngModel)]="currentBpm"
                  name="currentBpm"
                  style="font-family: var(--font-mono)"
                />
              </div>

              <div class="field">
                <label>{{ 'exercise.target_bpm' | translate }}</label>
                <input
                  type="number"
                  [(ngModel)]="targetBpm"
                  name="targetBpm"
                  style="font-family: var(--font-mono)"
                />
              </div>
            </div>
          </fieldset>
        }

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">
            {{ 'exercise.cancel' | translate }}
          </button>
          <button type="submit" class="btn btn-primary" [disabled]="!isValid()">
            {{ 'exercise.save' | translate }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class ExerciseFormComponent implements OnInit {
  @Input() flatCategories: CategoryTreeNode[] = []
  @Output() saved = new EventEmitter<CreateExerciseInput>()
  @Output() cancelled = new EventEmitter<void>()

  private readonly catalogSvc = inject(CatalogService)

  type: 'general' | 'repertoire' = 'general'
  name = ''
  description = ''
  difficulty = 3
  bpm: number | null = null
  manualPriority = ''
  favorite = false
  notes = ''
  selectedCategoryIds = new Set<string>()
  title = ''
  artistComposer = ''
  section = ''
  repertoireStatusKey = ''
  currentBpm: number | null = null
  targetBpm: number | null = null

  repertoireStatuses = signal<CatalogEntry[]>([])

  async ngOnInit(): Promise<void> {
    if (this.flatCategories.length > 0) {
      this.selectedCategoryIds.add(this.flatCategories[0].id)
    }
  }

  async onTypeChange(newType: 'general' | 'repertoire'): Promise<void> {
    if (newType === 'repertoire' && this.repertoireStatuses().length === 0) {
      this.repertoireStatuses.set(
        (await this.catalogSvc.getValues('repertoire_status')) as CatalogEntry[],
      )
    }
  }

  toggleCategory(id: string): void {
    if (this.selectedCategoryIds.has(id)) {
      this.selectedCategoryIds.delete(id)
    } else {
      this.selectedCategoryIds.add(id)
    }
  }

  isValid(): boolean {
    return (
      this.name.trim().length > 0 &&
      this.difficulty >= 1 &&
      this.difficulty <= 5 &&
      this.selectedCategoryIds.size > 0
    )
  }

  submit(): void {
    if (!this.isValid()) return
    const input: CreateExerciseInput = {
      name: this.name.trim(),
      description: this.description || null,
      difficulty: this.difficulty,
      bpm: this.bpm,
      manualPriority: (this.manualPriority || null) as never,
      favorite: this.favorite,
      notes: this.notes || undefined,
      categoryIds: [...this.selectedCategoryIds],
      type: this.type,
    }
    if (this.type === 'repertoire') {
      input.title = this.title || null
      input.artistComposer = this.artistComposer || null
      input.section = this.section || null
      input.repertoireStatusKey = this.repertoireStatusKey || null
      input.currentBpm = this.currentBpm
      input.targetBpm = this.targetBpm
    }
    this.saved.emit(input)
    this.reset()
  }

  private reset(): void {
    this.type = 'general'
    this.name = ''
    this.description = ''
    this.difficulty = 3
    this.bpm = null
    this.manualPriority = ''
    this.favorite = false
    this.notes = ''
    this.selectedCategoryIds = new Set()
    this.title = ''
    this.artistComposer = ''
    this.section = ''
    this.repertoireStatusKey = ''
    this.currentBpm = null
    this.targetBpm = null
  }
}
