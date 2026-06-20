import { Component, OnInit, signal, computed, inject, Input } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { ExerciseListComponent } from './exercise-list.component'
import { ExerciseFormComponent } from './exercise-form.component'
import { ExerciseDetailComponent } from './exercise-detail.component'
import type { Exercise } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)])
}

@Component({
  selector: 'app-exercises-page',
  standalone: true,
  imports: [TranslatePipe, ExerciseListComponent, ExerciseFormComponent, ExerciseDetailComponent],
  template: `
    <section>
      <h2>{{ 'exercise.title' | translate }}</h2>

      <div>
        <label>
          <input type="checkbox" [checked]="showArchived()" (change)="toggleArchived()" />
          {{ 'exercise.show_archived' | translate }}
        </label>
        <label>
          <input type="checkbox" [checked]="showFavorites()" (change)="toggleFavorites()" />
          {{ 'exercise.only_favorites' | translate }}
        </label>
      </div>

      <button (click)="showForm.set(!showForm())">
        {{ (showForm() ? 'exercise.cancel' : 'exercise.add') | translate }}
      </button>

      @if (showForm()) {
        <app-exercise-form
          [flatCategories]="flatCategories()"
          (saved)="onCreate($event)"
          (cancelled)="showForm.set(false)"
        />
      }

      @if (selectedExercise()) {
        <app-exercise-detail
          [exercise]="selectedExercise()!"
          (closed)="selectedExercise.set(null)"
        />
      } @else if (loading()) {
        <p>{{ 'common.loading' | translate }}</p>
      } @else {
        <app-exercise-list
          [exercises]="exercises()"
          (selected)="selectedExercise.set($event)"
          (archived)="onArchive($event)"
          (duplicated)="onDuplicate($event)"
        />
      }
    </section>
  `,
})
export class ExercisesPageComponent implements OnInit {
  private readonly exerciseSvc = inject(ExerciseService)
  private readonly categorySvc = inject(CategoryService)

  exercises = signal<Exercise[]>([])
  loading = signal(true)
  showForm = signal(false)
  showArchived = signal(false)
  showFavorites = signal(false)
  selectedExercise = signal<Exercise | null>(null)
  categories = signal<CategoryTreeNode[]>([])
  flatCategories = computed(() => flattenTree(this.categories()))

  async ngOnInit(): Promise<void> {
    const [_, cats] = await Promise.all([this.load(), this.categorySvc.getAll()])
    this.categories.set(cats)
  }

  toggleArchived(): void {
    this.showArchived.update((v) => !v)
    this.load()
  }

  toggleFavorites(): void {
    this.showFavorites.update((v) => !v)
    this.load()
  }

  async onCreate(data: Parameters<ExerciseService['create']>[0]): Promise<void> {
    await this.exerciseSvc.create(data)
    this.showForm.set(false)
    await this.load()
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
