import { Component, OnInit, signal, inject } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { ExerciseService } from '../../application/exercise.service'
import { ExerciseListComponent } from './exercise-list.component'
import { ExerciseDetailComponent } from './exercise-detail.component'
import { ExerciseTypeSelectDialogComponent } from './exercise-type-select-dialog.component'
import type { Exercise } from '../../domain/exercise'

@Component({
  selector: 'app-exercises-page',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    ToggleSwitch,
    Button,
    ExerciseListComponent,
    ExerciseDetailComponent,
    ExerciseTypeSelectDialogComponent,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'exercise.title' | translate }}</h1>
        <p-button
          [label]="'exercise.add' | translate"
          severity="primary"
          (onClick)="showTypeDialog = true"
        />
      </div>

      <app-exercise-type-select-dialog
        [(visible)]="showTypeDialog"
        (typeSelected)="onTypeSelected($event)"
      />

      <div style="display:flex;gap:24px;align-items:center">
        <div style="display:flex;align-items:center;gap:8px">
          <p-toggleswitch
            [(ngModel)]="showArchivedVal"
            (onChange)="toggleArchived()"
            inputId="archivedToggle"
          />
          <label
            for="archivedToggle"
            style="font-size:14px;color:var(--text-secondary);cursor:pointer"
          >
            {{ 'exercise.show_archived' | translate }}
          </label>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <p-toggleswitch
            [(ngModel)]="showFavoritesVal"
            (onChange)="toggleFavorites()"
            inputId="favToggle"
          />
          <label for="favToggle" style="font-size:14px;color:var(--text-secondary);cursor:pointer">
            {{ 'exercise.only_favorites' | translate }}
          </label>
        </div>
      </div>

      @if (selectedExercise()) {
        <app-exercise-detail
          [exercise]="selectedExercise()!"
          (closed)="selectedExercise.set(null)"
        />
      } @else if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else {
        <app-exercise-list
          [exercises]="exercises()"
          (selected)="selectedExercise.set($event)"
          (editRequested)="onEdit($event)"
          (archived)="onArchive($event)"
          (duplicated)="onDuplicate($event)"
        />
      }
    </div>
  `,
})
export class ExercisesPageComponent implements OnInit {
  private readonly exerciseSvc = inject(ExerciseService)
  private readonly router = inject(Router)

  exercises = signal<Exercise[]>([])
  loading = signal(true)
  showArchived = signal(false)
  showFavorites = signal(false)
  selectedExercise = signal<Exercise | null>(null)

  showTypeDialog = false
  showArchivedVal = false
  showFavoritesVal = false

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleArchived(): void {
    this.showArchived.set(this.showArchivedVal)
    this.load()
  }

  toggleFavorites(): void {
    this.showFavorites.set(this.showFavoritesVal)
    this.load()
  }

  onTypeSelected(type: string): void {
    void this.router.navigate(['/exercises', 'new', type])
  }

  onEdit(ex: Exercise): void {
    void this.router.navigate(['/exercises', ex.id, 'edit'])
  }

  async onArchive(id: string): Promise<void> {
    await this.exerciseSvc.archive(id)
    await this.load()
  }

  async onDuplicate(id: string): Promise<void> {
    await this.exerciseSvc.duplicate(id)
    await this.load()
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    this.exercises.set(
      await this.exerciseSvc.getAll({
        archived: this.showArchived() ? undefined : false,
        favorite: this.showFavorites() ? true : undefined,
      }),
    )
    this.loading.set(false)
  }
}
