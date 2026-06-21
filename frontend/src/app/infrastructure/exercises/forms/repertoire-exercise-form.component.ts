import { Component } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'

@Component({
  selector: 'app-repertoire-exercise-form',
  standalone: true,
  imports: [TranslatePipe, Message],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'exercise.type_repertoire' | translate }}</h1>
      </div>
      <p-message severity="info" [text]="'exercise.form_coming_soon' | translate" />
    </div>
  `,
})
export class RepertoireExerciseFormComponent {}
