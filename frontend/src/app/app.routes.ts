import { Routes } from '@angular/router'
import { AppShellComponent } from './infrastructure/app-shell.component'
import { DashboardComponent } from './infrastructure/dashboard/dashboard.component'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'
import { ExerciseNewPageComponent } from './infrastructure/exercises/exercise-new-page.component'
import { ExerciseEditPageComponent } from './infrastructure/exercises/exercise-edit-page.component'
import { ExercisePrintComponent } from './infrastructure/exercises/exercise-print.component'
import { TemplatesPageComponent } from './infrastructure/templates/templates-page.component'
import { PracticeStackComponent } from './infrastructure/practices/practice-stack.component'
import { PracticeHistoryComponent } from './infrastructure/practices/practice-history.component'
import { TipsPageComponent } from './infrastructure/tips/tips-page.component'

export const routes: Routes = [
  {
    path: 'print/exercise/:id',
    component: ExercisePrintComponent,
  },
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'practices', component: PracticeStackComponent },
      {
        path: 'exercises',
        children: [
          { path: '', component: ExercisesPageComponent },
          { path: 'new/:type', component: ExerciseNewPageComponent },
          { path: ':id/edit', component: ExerciseEditPageComponent },
        ],
      },
      { path: 'templates', component: TemplatesPageComponent },
      { path: 'categories', component: CategoriesPageComponent },
      { path: 'history', component: PracticeHistoryComponent },
      { path: 'tips', component: TipsPageComponent },
    ],
  },
]
