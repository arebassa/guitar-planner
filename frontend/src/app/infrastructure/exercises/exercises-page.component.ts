import { Component, OnInit, signal, computed, inject } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { AttachmentService } from '../../application/attachment.service'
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
  imports: [
    TranslatePipe,
    FormsModule,
    ToggleSwitch,
    Button,
    ExerciseListComponent,
    ExerciseFormComponent,
    ExerciseDetailComponent,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'exercise.title' | translate }}</h1>
        <p-button
          [label]="
            (showForm() || exerciseBeingEdited() ? 'exercise.cancel' : 'exercise.add') | translate
          "
          [severity]="showForm() || exerciseBeingEdited() ? 'secondary' : 'primary'"
          [outlined]="!!(showForm() || exerciseBeingEdited())"
          (onClick)="toggleOrCancelForm()"
        />
      </div>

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

      @if (showForm() || exerciseBeingEdited()) {
        <app-exercise-form
          [flatCategories]="flatCategories()"
          [exerciseToEdit]="exerciseBeingEdited()"
          (saved)="onSave($event)"
          (cancelled)="cancelForm()"
        />
      }

      @if (!exerciseBeingEdited()) {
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
      }
    </div>
  `,
})
export class ExercisesPageComponent implements OnInit {
  private readonly exerciseSvc = inject(ExerciseService)
  private readonly categorySvc = inject(CategoryService)
  private readonly attachmentSvc = inject(AttachmentService)

  exercises = signal<Exercise[]>([])
  loading = signal(true)
  showForm = signal(false)
  showArchived = signal(false)
  showFavorites = signal(false)
  selectedExercise = signal<Exercise | null>(null)
  exerciseBeingEdited = signal<Exercise | null>(null)
  categories = signal<CategoryTreeNode[]>([])
  flatCategories = computed(() => flattenTree(this.categories()))

  showArchivedVal = false
  showFavoritesVal = false

  async ngOnInit(): Promise<void> {
    const [_, cats] = await Promise.all([this.load(), this.categorySvc.getAll()])
    this.categories.set(cats)
  }

  toggleArchived(): void {
    this.showArchived.set(this.showArchivedVal)
    this.load()
  }

  toggleFavorites(): void {
    this.showFavorites.set(this.showFavoritesVal)
    this.load()
  }

  onEdit(ex: Exercise): void {
    this.exerciseBeingEdited.set(ex)
    this.showForm.set(false)
    this.selectedExercise.set(null)
  }

  toggleOrCancelForm(): void {
    if (this.showForm() || this.exerciseBeingEdited()) {
      this.cancelForm()
    } else {
      this.showForm.set(true)
    }
  }

  cancelForm(): void {
    this.showForm.set(false)
    this.exerciseBeingEdited.set(null)
  }

  async onSave(event: {
    data: Parameters<ExerciseService['create']>[0]
    files: File[]
  }): Promise<void> {
    const editing = this.exerciseBeingEdited()
    if (editing) {
      await this.exerciseSvc.update(editing.id, event.data)
      this.exerciseBeingEdited.set(null)
    } else {
      const created = await this.exerciseSvc.create(event.data)
      for (const file of event.files) {
        await this.attachmentSvc.upload(created.id, file)
      }
      this.showForm.set(false)
    }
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
