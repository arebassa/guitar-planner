import { Component, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'
import { TemplatesPageComponent } from './infrastructure/templates/templates-page.component'
import { PracticeStackComponent } from './infrastructure/practices/practice-stack.component'
import { PracticeExecutionComponent } from './infrastructure/practices/practice-execution.component'
import type { Practice } from './domain/practice'

type View = 'categories' | 'exercises' | 'templates' | 'practices'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    TranslatePipe,
    CategoriesPageComponent,
    ExercisesPageComponent,
    TemplatesPageComponent,
    PracticeStackComponent,
    PracticeExecutionComponent,
  ],
  template: `
    <h1>{{ 'app.title' | translate }}</h1>
    <nav>
      <button (click)="navigateTo('categories')">{{ 'nav.categories' | translate }}</button>
      <button (click)="navigateTo('exercises')">{{ 'nav.exercises' | translate }}</button>
      <button (click)="navigateTo('templates')">{{ 'nav.templates' | translate }}</button>
      <button (click)="navigateTo('practices')">{{ 'nav.practices' | translate }}</button>
    </nav>
    @if (view() === 'categories') {
      <app-categories-page />
    } @else if (view() === 'exercises') {
      <app-exercises-page />
    } @else if (view() === 'templates') {
      <app-templates-page />
    } @else if (activePractice()) {
      <app-practice-execution [practice]="activePractice()!" (done)="onExecutionDone()" />
    } @else {
      <app-practice-stack (startExecution)="onStartExecution($event)" />
    }
  `,
})
export class AppComponent {
  readonly view = signal<View>('categories')
  readonly activePractice = signal<Practice | null>(null)

  constructor() {
    inject(TranslateService).use('es')
  }

  navigateTo(v: View): void {
    this.activePractice.set(null)
    this.view.set(v)
  }

  onStartExecution(practice: Practice): void {
    this.activePractice.set(practice)
  }

  onExecutionDone(): void {
    this.activePractice.set(null)
  }
}
