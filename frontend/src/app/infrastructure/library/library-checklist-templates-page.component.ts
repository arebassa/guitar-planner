import { Component, inject } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'

@Component({
  selector: 'app-library-checklist-templates-page',
  standalone: true,
  imports: [TranslatePipe, Button],
  template: `
    <div style="padding: 24px; display: flex; flex-direction: column; gap: 16px">
      <div style="display: flex; align-items: center; justify-content: space-between">
        <h1 style="margin: 0">{{ 'library.checklist_template.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.checklist_template.new' | translate"
          (onClick)="router.navigate(['/library/checklist-templates/new'])"
        />
      </div>
    </div>
  `,
})
export class LibraryChecklistTemplatesPageComponent {
  readonly router = inject(Router)
}
