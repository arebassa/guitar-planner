import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { VariationService } from '../../application/variation.service'
import { VariationListComponent } from './variation-list.component'
import { VariationFormComponent } from './variation-form.component'
import type { Exercise } from '../../domain/exercise'
import type { Variation, CreateVariationInput } from '../../domain/variation'

@Component({
  selector: 'app-exercise-detail',
  standalone: true,
  imports: [TranslatePipe, VariationListComponent, VariationFormComponent],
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

      @if (exercise.type === 'repertoire') {
        <fieldset>
          <legend>{{ 'exercise.repertoire_section' | translate }}</legend>
          @if (exercise.title) {
            <p>{{ 'exercise.title' | translate }}: {{ exercise.title }}</p>
          }
          @if (exercise.artistComposer) {
            <p>{{ 'exercise.artist_composer' | translate }}: {{ exercise.artistComposer }}</p>
          }
          @if (exercise.section) {
            <p>{{ 'exercise.section' | translate }}: {{ exercise.section }}</p>
          }
          @if (exercise.repertoireStatusKey) {
            <p>
              {{ 'exercise.repertoire_status' | translate }}:
              {{ 'catalog.repertoire_status.' + exercise.repertoireStatusKey | translate }}
            </p>
          }
          @if (exercise.currentBpm) {
            <p>{{ 'exercise.current_bpm' | translate }}: {{ exercise.currentBpm }}</p>
          }
          @if (exercise.targetBpm) {
            <p>{{ 'exercise.target_bpm' | translate }}: {{ exercise.targetBpm }}</p>
          }
        </fieldset>
      }

      <hr />

      <h4>{{ 'variation.title' | translate }}</h4>

      <label>
        <input type="checkbox" [checked]="showArchived()" (change)="toggleArchived()" />
        {{ 'variation.show_archived' | translate }}
      </label>

      <button (click)="showForm.set(!showForm())">
        {{ (showForm() ? 'variation.cancel' : 'variation.add') | translate }}
      </button>

      @if (showForm()) {
        <app-variation-form (saved)="onCreate($event)" (cancelled)="showForm.set(false)" />
      }

      <app-variation-list [variations]="variations()" (archived)="onArchive($event)" />

      <hr />
      <button (click)="closed.emit()">{{ 'exercise.close' | translate }}</button>
    </div>
  `,
})
export class ExerciseDetailComponent implements OnInit {
  @Input() exercise!: Exercise
  @Output() closed = new EventEmitter<void>()

  private readonly variationSvc = inject(VariationService)

  variations = signal<Variation[]>([])
  showForm = signal(false)
  showArchived = signal(false)

  async ngOnInit(): Promise<void> {
    await this.loadVariations()
  }

  toggleArchived(): void {
    this.showArchived.update((v) => !v)
    this.loadVariations()
  }

  async onCreate(input: CreateVariationInput): Promise<void> {
    await this.variationSvc.create(this.exercise.id, input)
    this.showForm.set(false)
    await this.loadVariations()
  }

  async onArchive(varId: string): Promise<void> {
    await this.variationSvc.archive(this.exercise.id, varId)
    await this.loadVariations()
  }

  private async loadVariations(): Promise<void> {
    this.variations.set(await this.variationSvc.getAll(this.exercise.id, this.showArchived()))
  }
}
