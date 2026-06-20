import { Component, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'
import { TemplatesPageComponent } from './infrastructure/templates/templates-page.component'

type View = 'categories' | 'exercises' | 'templates'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TranslatePipe, CategoriesPageComponent, ExercisesPageComponent, TemplatesPageComponent],
  template: `
    <h1>{{ 'app.title' | translate }}</h1>
    <nav>
      <button (click)="view.set('categories')">{{ 'nav.categories' | translate }}</button>
      <button (click)="view.set('exercises')">{{ 'nav.exercises' | translate }}</button>
      <button (click)="view.set('templates')">{{ 'nav.templates' | translate }}</button>
    </nav>
    @if (view() === 'categories') {
      <app-categories-page />
    } @else if (view() === 'exercises') {
      <app-exercises-page />
    } @else {
      <app-templates-page />
    }
  `,
})
export class AppComponent {
  readonly view = signal<View>('categories')

  constructor() {
    inject(TranslateService).use('es')
  }
}
