import { Component } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'

@Component({
  selector: 'app-chord-progression-exercise-form',
  standalone: true,
  imports: [TranslatePipe, Message],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'exercise.type_chord_progression' | translate }}</h1>
      </div>
      <p-message severity="info" [text]="'exercise.form_coming_soon' | translate" />
    </div>
  `,
})
export class ChordProgressionExerciseFormComponent {}
