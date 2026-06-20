import { Component, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TranslatePipe, CategoriesPageComponent, ExercisesPageComponent],
  template: `
    <h1>{{ 'app.title' | translate }}</h1>
    <nav>
      <button (click)="view.set('categories')">{{ 'nav.categories' | translate }}</button>
      <button (click)="view.set('exercises')">{{ 'nav.exercises' | translate }}</button>
    </nav>
    @if (view() === 'categories') {
      <app-categories-page />
    } @else {
      <app-exercises-page />
    }
  `,
})
export class AppComponent {
  readonly view = signal<'categories' | 'exercises'>('categories')

  constructor() {
    inject(TranslateService).use('es')
  }
}
