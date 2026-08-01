import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'
import { FreeExerciseFormComponent } from './forms/free-exercise-form.component'
import { StrummingExerciseFormComponent } from './forms/strumming-exercise-form.component'
import { ChordChangesExerciseFormComponent } from './forms/chord-changes-exercise-form.component'
import { ChordProgressionExerciseFormComponent } from './forms/chord-progression-exercise-form.component'
import { ScalesExerciseFormComponent } from './forms/scales-exercise-form.component'
import { RepertoireExerciseFormComponent } from './forms/repertoire-exercise-form.component'
import { FretboardNotesExerciseFormComponent } from './forms/fretboard-notes-exercise-form.component'
import { FretboardSweepExerciseFormComponent } from './forms/fretboard-sweep-exercise-form.component'
import { DegreeChangesExerciseFormComponent } from './forms/degree-changes-exercise-form.component'
import { SightReadingExerciseFormComponent } from './forms/sight-reading-exercise-form.component'
import { GuitarProExerciseFormComponent } from './forms/guitar-pro-exercise-form.component'
import { SpiderwalkExerciseFormComponent } from './forms/spiderwalk-exercise-form.component'
import { LooperExerciseFormComponent } from './forms/looper-exercise-form.component'
import { CagedExerciseFormComponent } from './forms/caged-exercise-form.component'
import { TriadShapesExerciseFormComponent } from './forms/triad-shapes-exercise-form.component'
import { TriadChangesExerciseFormComponent } from './forms/triad-changes-exercise-form.component'

@Component({
  selector: 'app-exercise-new-page',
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
    DegreeChangesExerciseFormComponent,
    SightReadingExerciseFormComponent,
    GuitarProExerciseFormComponent,
    SpiderwalkExerciseFormComponent,
    LooperExerciseFormComponent,
    CagedExerciseFormComponent,
    TriadShapesExerciseFormComponent,
    TriadChangesExerciseFormComponent,
  ],
  template: `
    @switch (exerciseType()) {
      @case ('free') {
        <app-free-exercise-form />
      }
      @case ('strumming') {
        <app-strumming-exercise-form />
      }
      @case ('chord_changes') {
        <app-chord-changes-exercise-form />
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
        <app-fretboard-notes-exercise-form />
      }
      @case ('fretboard_sweep') {
        <app-fretboard-sweep-exercise-form />
      }
      @case ('degree_changes') {
        <app-degree-changes-exercise-form />
      }
      @case ('sight_reading') {
        <app-sight-reading-exercise-form />
      }
      @case ('guitar_pro') {
        <app-guitar-pro-exercise-form />
      }
      @case ('spiderwalk') {
        <app-spiderwalk-exercise-form />
      }
      @case ('looper') {
        <app-looper-exercise-form />
      }
      @case ('caged') {
        <app-caged-exercise-form />
      }
      @case ('triad_shapes') {
        <app-triad-shapes-exercise-form />
      }
      @case ('triad_changes') {
        <app-triad-changes-exercise-form />
      }
      @default {
        <div class="page-content">
          <p-message severity="warn" [text]="'exercise.type_not_supported' | translate" />
        </div>
      }
    }
  `,
})
export class ExerciseNewPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)

  readonly exerciseType = signal('')

  ngOnInit(): void {
    this.exerciseType.set(this.route.snapshot.paramMap.get('type') ?? '')
  }
}
