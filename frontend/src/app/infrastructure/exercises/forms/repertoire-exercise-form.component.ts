import { Component, inject } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Message } from 'primeng/message'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../../shared/form-page-shell.component'

@Component({
  selector: 'app-repertoire-exercise-form',
  standalone: true,
  imports: [TranslatePipe, Message, FormPageShellComponent, FormPageShellContentDirective],
  template: `
    <app-form-page-shell
      titleKey="exercise.type_repertoire"
      contentWidth="fluid"
      (back)="navigateBack()"
    >
      <ng-template formPageShellContent>
        <p-message severity="info" [text]="'exercise.form_coming_soon' | translate" />
      </ng-template>
    </app-form-page-shell>
  `,
})
export class RepertoireExerciseFormComponent {
  private readonly router = inject(Router)

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }
}
