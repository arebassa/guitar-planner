import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'
import { ExerciseService } from '../../application/exercise.service'
import { FreeExerciseFormComponent } from './forms/free-exercise-form.component'
import { StrummingExerciseFormComponent } from './forms/strumming-exercise-form.component'
import { ChordChangesExerciseFormComponent } from './forms/chord-changes-exercise-form.component'
import { ChordProgressionExerciseFormComponent } from './forms/chord-progression-exercise-form.component'
import { ScalesExerciseFormComponent } from './forms/scales-exercise-form.component'
import { RepertoireExerciseFormComponent } from './forms/repertoire-exercise-form.component'
import { FretboardNotesExerciseFormComponent } from './forms/fretboard-notes-exercise-form.component'
import { FretboardSweepExerciseFormComponent } from './forms/fretboard-sweep-exercise-form.component'
import type { Exercise } from '../../domain/exercise'

const KNOWN_TYPES = new Set([
  'free',
  'strumming',
  'chord_changes',
  'chord_progression',
  'scales',
  'repertoire',
  'fretboard_notes',
  'fretboard_sweep',
])

@Component({
  selector: 'app-exercise-edit-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Message,
    FreeExerciseFormComponent,
    StrummingExerciseFormComponent,
    ChordChangesExerciseFormComponent,
    ChordProgressionExerciseFormComponent,
    ScalesExerciseFormComponent,
    RepertoireExerciseFormComponent,
    FretboardNotesExerciseFormComponent,
    FretboardSweepExerciseFormComponent,
  ],
  template: `
    @if (loading()) {
      <div class="page-content">
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      </div>
    } @else if (!exercise()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.not_found' | translate" />
      </div>
    } @else if (!knownType()) {
      <div class="page-content">
        <p-message severity="warn" [text]="'exercise.type_not_supported' | translate" />
      </div>
    } @else {
      @switch (exercise()!.type) {
        @case ('free') {
          <app-free-exercise-form [exerciseInput]="exercise()" />
        }
        @case ('strumming') {
          <app-strumming-exercise-form [exerciseInput]="exercise()" />
        }
        @case ('chord_changes') {
          <app-chord-changes-exercise-form [exerciseInput]="exercise()" />
        }
        @case ('chord_progression') {
          <app-chord-progression-exercise-form />
        }
        @case ('scales') {
          <app-scales-exercise-form />
        }
        @case ('repertoire') {
          <app-repertoire-exercise-form />
        }
        @case ('fretboard_notes') {
          <app-fretboard-notes-exercise-form [exerciseInput]="exercise()" />
        }
        @case ('fretboard_sweep') {
          <app-fretboard-sweep-exercise-form [exerciseInput]="exercise()" />
        }
      }
    }
  `,
})
export class ExerciseEditPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly exerciseSvc = inject(ExerciseService)

  readonly exercise = signal<Exercise | null>(null)
  readonly loading = signal(true)
  readonly knownType = signal(false)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? ''
    try {
      const ex = await this.exerciseSvc.getOne(id)
      this.exercise.set(ex)
      this.knownType.set(KNOWN_TYPES.has(ex.type))
    } catch {
      // exercise not found — exercise() stays null
    } finally {
      this.loading.set(false)
    }
  }
}
