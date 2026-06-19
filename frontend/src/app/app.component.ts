import { Component, inject } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TranslatePipe, CategoriesPageComponent],
  template: `
    <h1>{{ 'app.title' | translate }}</h1>
    <app-categories-page />
  `,
})
export class AppComponent {
  constructor() {
    inject(TranslateService).use('es')
  }
}
