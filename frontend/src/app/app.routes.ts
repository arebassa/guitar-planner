import { Routes } from '@angular/router'
import { AppShellComponent } from './infrastructure/app-shell.component'
import { DashboardComponent } from './infrastructure/dashboard/dashboard.component'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { CategoryNewPageComponent } from './infrastructure/categories/category-new-page.component'
import { CategoryEditPageComponent } from './infrastructure/categories/category-edit-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'
import { ExerciseNewPageComponent } from './infrastructure/exercises/exercise-new-page.component'
import { ExerciseEditPageComponent } from './infrastructure/exercises/exercise-edit-page.component'
import { ExercisePrintComponent } from './infrastructure/exercises/exercise-print.component'
import { TemplatesPageComponent } from './infrastructure/templates/templates-page.component'
import { TemplateFormPageComponent } from './infrastructure/templates/template-form-page.component'
import { PracticeStackComponent } from './infrastructure/practices/practice-stack.component'
import { QuickPracticePageComponent } from './infrastructure/practices/quick-practice-page.component'
import { CalendarPageComponent } from './infrastructure/practices/calendar-page.component'
import { PracticeHistoryComponent } from './infrastructure/practices/practice-history.component'
import { PracticeExecutionPageComponent } from './infrastructure/practices/practice-execution-page.component'
import { TipsPageComponent } from './infrastructure/tips/tips-page.component'
import { TipNewPageComponent } from './infrastructure/tips/tip-new-page.component'
import { TipEditPageComponent } from './infrastructure/tips/tip-edit-page.component'
import { LibraryChordsPageComponent } from './infrastructure/library/library-chords-page.component'
import { LibraryChordDetailPageComponent } from './infrastructure/library/library-chord-detail-page.component'
import { LibraryChordFormPageComponent } from './infrastructure/library/library-chord-form-page.component'
import { LibraryStrummingPatternsPageComponent } from './infrastructure/library/library-strumming-patterns-page.component'
import { LibraryStrummingPatternFormPageComponent } from './infrastructure/library/library-strumming-pattern-form-page.component'
import { LibraryChordProgressionsPageComponent } from './infrastructure/library/library-chord-progressions-page.component'
import { LibraryChordProgressionFormPageComponent } from './infrastructure/library/library-chord-progression-form-page.component'
import { LibraryBooksPageComponent } from './infrastructure/library/library-books-page.component'
import { LibraryBookFormPageComponent } from './infrastructure/library/library-book-form-page.component'
import { LibraryBookDetailPageComponent } from './infrastructure/library/library-book-detail-page.component'
import { LibraryFretboardDrillsPageComponent } from './infrastructure/library/library-fretboard-drills-page.component'
import { LibraryFretboardDrillFormPageComponent } from './infrastructure/library/library-fretboard-drill-form-page.component'
import { LibrarySweepDrillsPageComponent } from './infrastructure/library/library-sweep-drills-page.component'
import { LibrarySweepDrillFormPageComponent } from './infrastructure/library/library-sweep-drill-form-page.component'
import { LibraryDegreesDrillsPageComponent } from './infrastructure/library/library-degrees-drills-page.component'
import { LibraryDegreesDrillFormPageComponent } from './infrastructure/library/library-degrees-drill-form-page.component'
import { LibrarySpiderwalkDrillsPageComponent } from './infrastructure/library/library-spiderwalk-drills-page.component'
import { LibrarySpiderwalkDrillFormPageComponent } from './infrastructure/library/library-spiderwalk-drill-form-page.component'
import { LibraryTriadShapesPageComponent } from './infrastructure/library/library-triad-shapes-page.component'
import { LibraryTriadShapeDrillsPageComponent } from './infrastructure/library/library-triad-shape-drills-page.component'
import { LibraryTriadShapeDrillFormPageComponent } from './infrastructure/library/library-triad-shape-drill-form-page.component'
import { LibraryTriadDrillsPageComponent } from './infrastructure/library/library-triad-drills-page.component'
import { LibraryTriadDrillFormPageComponent } from './infrastructure/library/library-triad-drill-form-page.component'
import { LibraryScalesPageComponent } from './infrastructure/library/library-scales-page.component'
import { LibraryScaleFormPageComponent } from './infrastructure/library/library-scale-form-page.component'
import { LibraryScaleDetailPageComponent } from './infrastructure/library/library-scale-detail-page.component'
import { LibraryScaleTypesPageComponent } from './infrastructure/library/library-scale-types-page.component'
import { LibraryScaleTypeFormPageComponent } from './infrastructure/library/library-scale-type-form-page.component'
import { LibraryChecklistTemplatesPageComponent } from './infrastructure/library/library-checklist-templates-page.component'
import { ChecklistTemplateFormPageComponent } from './infrastructure/library/checklist-template-form-page.component'
import { SettingsPageComponent } from './infrastructure/settings/settings-page.component'
import { MetronomePresetsPageComponent } from './infrastructure/metronome/metronome-presets-page.component'
import { MetronomePresetFormPageComponent } from './infrastructure/metronome/metronome-preset-form-page.component'
import { MetronomeSettingsPageComponent } from './infrastructure/metronome/metronome-settings-page.component'

export const routes: Routes = [
  {
    path: 'print/exercise/:id',
    component: ExercisePrintComponent,
  },
  {
    path: 'practices/:id/execute',
    component: PracticeExecutionPageComponent,
  },
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'practices', component: PracticeStackComponent },
      { path: 'practices/quick', component: QuickPracticePageComponent },
      { path: 'calendar', component: CalendarPageComponent },
      {
        path: 'exercises',
        children: [
          { path: '', component: ExercisesPageComponent },
          { path: 'new/:type', component: ExerciseNewPageComponent },
          { path: ':id/edit', component: ExerciseEditPageComponent },
        ],
      },
      {
        path: 'templates',
        children: [
          { path: '', component: TemplatesPageComponent },
          { path: 'new', component: TemplateFormPageComponent },
          { path: ':id/edit', component: TemplateFormPageComponent },
        ],
      },
      {
        path: 'categories',
        children: [
          { path: '', component: CategoriesPageComponent },
          { path: 'new', component: CategoryNewPageComponent },
          { path: ':id/edit', component: CategoryEditPageComponent },
        ],
      },
      { path: 'history', component: PracticeHistoryComponent },
      { path: 'settings', component: SettingsPageComponent },
      {
        path: 'tips',
        children: [
          { path: '', component: TipsPageComponent },
          { path: 'new', component: TipNewPageComponent },
          { path: ':id', component: TipEditPageComponent, data: { viewOnly: true } },
          { path: ':id/edit', component: TipEditPageComponent },
        ],
      },
      {
        path: 'library',
        children: [
          {
            path: 'chords',
            children: [
              { path: '', component: LibraryChordsPageComponent },
              { path: 'new', component: LibraryChordFormPageComponent },
              { path: ':id', component: LibraryChordDetailPageComponent },
              { path: ':id/edit', component: LibraryChordFormPageComponent },
            ],
          },
          {
            path: 'strumming-patterns',
            children: [
              { path: '', component: LibraryStrummingPatternsPageComponent },
              {
                path: 'new',
                component: LibraryStrummingPatternFormPageComponent,
              },
              {
                path: ':id',
                component: LibraryStrummingPatternFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryStrummingPatternFormPageComponent,
              },
            ],
          },
          {
            path: 'chord-progressions',
            children: [
              { path: '', component: LibraryChordProgressionsPageComponent },
              {
                path: 'new',
                component: LibraryChordProgressionFormPageComponent,
              },
              {
                path: ':id',
                component: LibraryChordProgressionFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryChordProgressionFormPageComponent,
              },
            ],
          },
          {
            path: 'books',
            children: [
              { path: '', component: LibraryBooksPageComponent },
              { path: 'new', component: LibraryBookFormPageComponent },
              { path: ':id', component: LibraryBookDetailPageComponent },
              { path: ':id/edit', component: LibraryBookFormPageComponent },
            ],
          },
          {
            path: 'fretboard-drills',
            children: [
              { path: '', component: LibraryFretboardDrillsPageComponent },
              {
                path: 'new',
                component: LibraryFretboardDrillFormPageComponent,
              },
              {
                path: ':id',
                component: LibraryFretboardDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryFretboardDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'sweep-drills',
            children: [
              { path: '', component: LibrarySweepDrillsPageComponent },
              { path: 'new', component: LibrarySweepDrillFormPageComponent },
              {
                path: ':id',
                component: LibrarySweepDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibrarySweepDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'degrees-drills',
            children: [
              { path: '', component: LibraryDegreesDrillsPageComponent },
              { path: 'new', component: LibraryDegreesDrillFormPageComponent },
              {
                path: ':id',
                component: LibraryDegreesDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryDegreesDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'spiderwalk-drills',
            children: [
              { path: '', component: LibrarySpiderwalkDrillsPageComponent },
              { path: 'new', component: LibrarySpiderwalkDrillFormPageComponent },
              {
                path: ':id',
                component: LibrarySpiderwalkDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibrarySpiderwalkDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'triad-shapes',
            component: LibraryTriadShapesPageComponent,
          },
          {
            path: 'triad-shape-drills',
            children: [
              { path: '', component: LibraryTriadShapeDrillsPageComponent },
              { path: 'new', component: LibraryTriadShapeDrillFormPageComponent },
              {
                path: ':id',
                component: LibraryTriadShapeDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryTriadShapeDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'triad-drills',
            children: [
              { path: '', component: LibraryTriadDrillsPageComponent },
              { path: 'new', component: LibraryTriadDrillFormPageComponent },
              {
                path: ':id',
                component: LibraryTriadDrillFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: LibraryTriadDrillFormPageComponent,
              },
            ],
          },
          {
            path: 'scale-types',
            children: [
              { path: '', component: LibraryScaleTypesPageComponent },
              { path: 'new', component: LibraryScaleTypeFormPageComponent },
              {
                path: ':id/edit',
                component: LibraryScaleTypeFormPageComponent,
              },
            ],
          },
          {
            path: 'scales',
            children: [
              { path: '', component: LibraryScalesPageComponent },
              { path: 'new', component: LibraryScaleFormPageComponent },
              { path: ':id', component: LibraryScaleDetailPageComponent },
              { path: ':id/edit', component: LibraryScaleFormPageComponent },
            ],
          },
          {
            path: 'checklist-templates',
            children: [
              { path: '', component: LibraryChecklistTemplatesPageComponent },
              { path: 'new', component: ChecklistTemplateFormPageComponent },
              {
                path: ':id',
                component: ChecklistTemplateFormPageComponent,
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                component: ChecklistTemplateFormPageComponent,
              },
            ],
          },
        ],
      },
      {
        path: 'metronome',
        children: [
          {
            path: 'presets',
            children: [
              { path: '', component: MetronomePresetsPageComponent },
              { path: 'new', component: MetronomePresetFormPageComponent },
              {
                path: ':id',
                component: MetronomePresetFormPageComponent,
                data: { viewOnly: true },
              },
              { path: ':id/edit', component: MetronomePresetFormPageComponent },
            ],
          },
          { path: 'settings', component: MetronomeSettingsPageComponent },
        ],
      },
    ],
  },
]
