import { Routes } from '@angular/router'
import { AppShellComponent } from './infrastructure/app-shell.component'
import { DashboardComponent } from './infrastructure/dashboard/dashboard.component'

export const routes: Routes = [
  {
    path: 'print/exercise/:id',
    loadComponent: () =>
      import('./infrastructure/exercises/exercise-print.component').then(
        (m) => m.ExercisePrintComponent,
      ),
  },
  {
    path: 'practices/:id/execute',
    loadComponent: () =>
      import('./infrastructure/practices/practice-execution-page.component').then(
        (m) => m.PracticeExecutionPageComponent,
      ),
  },
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      {
        path: 'practices',
        loadComponent: () =>
          import('./infrastructure/practices/practice-stack.component').then(
            (m) => m.PracticeStackComponent,
          ),
      },
      {
        path: 'practices/quick',
        loadComponent: () =>
          import('./infrastructure/practices/quick-practice-page.component').then(
            (m) => m.QuickPracticePageComponent,
          ),
      },
      {
        path: 'calendar',
        loadComponent: () =>
          import('./infrastructure/practices/calendar-page.component').then(
            (m) => m.CalendarPageComponent,
          ),
      },
      {
        path: 'exercises',
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./infrastructure/exercises/exercises-page.component').then(
                (m) => m.ExercisesPageComponent,
              ),
          },
          {
            path: 'new/:type',
            loadComponent: () =>
              import('./infrastructure/exercises/exercise-new-page.component').then(
                (m) => m.ExerciseNewPageComponent,
              ),
          },
          {
            path: ':id/edit',
            loadComponent: () =>
              import('./infrastructure/exercises/exercise-edit-page.component').then(
                (m) => m.ExerciseEditPageComponent,
              ),
          },
        ],
      },
      {
        path: 'templates',
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./infrastructure/templates/templates-page.component').then(
                (m) => m.TemplatesPageComponent,
              ),
          },
          {
            path: 'new',
            loadComponent: () =>
              import('./infrastructure/templates/template-form-page.component').then(
                (m) => m.TemplateFormPageComponent,
              ),
          },
          {
            path: ':id/edit',
            loadComponent: () =>
              import('./infrastructure/templates/template-form-page.component').then(
                (m) => m.TemplateFormPageComponent,
              ),
          },
        ],
      },
      {
        path: 'history',
        loadComponent: () =>
          import('./infrastructure/practices/practice-history.component').then(
            (m) => m.PracticeHistoryComponent,
          ),
      },
      {
        path: 'history/fretboard',
        loadComponent: () =>
          import('./infrastructure/practices/fretboard-stats-page.component').then(
            (m) => m.FretboardStatsPageComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./infrastructure/settings/settings-page.component').then(
            (m) => m.SettingsPageComponent,
          ),
      },
      {
        path: 'tips',
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./infrastructure/tips/tips-page.component').then((m) => m.TipsPageComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import('./infrastructure/tips/tip-new-page.component').then(
                (m) => m.TipNewPageComponent,
              ),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./infrastructure/tips/tip-edit-page.component').then(
                (m) => m.TipEditPageComponent,
              ),
            data: { viewOnly: true },
          },
          {
            path: ':id/edit',
            loadComponent: () =>
              import('./infrastructure/tips/tip-edit-page.component').then(
                (m) => m.TipEditPageComponent,
              ),
          },
        ],
      },
      {
        path: 'library',
        children: [
          {
            path: 'chords',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-chords-page.component').then(
                    (m) => m.LibraryChordsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-form-page.component').then(
                    (m) => m.LibraryChordFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-detail-page.component').then(
                    (m) => m.LibraryChordDetailPageComponent,
                  ),
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-form-page.component').then(
                    (m) => m.LibraryChordFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'strumming-patterns',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-strumming-patterns-page.component').then(
                    (m) => m.LibraryStrummingPatternsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-strumming-pattern-form-page.component').then(
                    (m) => m.LibraryStrummingPatternFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-strumming-pattern-form-page.component').then(
                    (m) => m.LibraryStrummingPatternFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-strumming-pattern-form-page.component').then(
                    (m) => m.LibraryStrummingPatternFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'chord-progressions',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-progressions-page.component').then(
                    (m) => m.LibraryChordProgressionsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-progression-form-page.component').then(
                    (m) => m.LibraryChordProgressionFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-progression-form-page.component').then(
                    (m) => m.LibraryChordProgressionFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-chord-progression-form-page.component').then(
                    (m) => m.LibraryChordProgressionFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'books',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-books-page.component').then(
                    (m) => m.LibraryBooksPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-book-form-page.component').then(
                    (m) => m.LibraryBookFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-book-detail-page.component').then(
                    (m) => m.LibraryBookDetailPageComponent,
                  ),
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-book-form-page.component').then(
                    (m) => m.LibraryBookFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'fretboard-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-fretboard-drills-page.component').then(
                    (m) => m.LibraryFretboardDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-fretboard-drill-form-page.component').then(
                    (m) => m.LibraryFretboardDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-fretboard-drill-form-page.component').then(
                    (m) => m.LibraryFretboardDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-fretboard-drill-form-page.component').then(
                    (m) => m.LibraryFretboardDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'sweep-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-sweep-drills-page.component').then(
                    (m) => m.LibrarySweepDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-sweep-drill-form-page.component').then(
                    (m) => m.LibrarySweepDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-sweep-drill-form-page.component').then(
                    (m) => m.LibrarySweepDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-sweep-drill-form-page.component').then(
                    (m) => m.LibrarySweepDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'degrees-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-degrees-drills-page.component').then(
                    (m) => m.LibraryDegreesDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-degrees-drill-form-page.component').then(
                    (m) => m.LibraryDegreesDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-degrees-drill-form-page.component').then(
                    (m) => m.LibraryDegreesDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-degrees-drill-form-page.component').then(
                    (m) => m.LibraryDegreesDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'spiderwalk-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-spiderwalk-drills-page.component').then(
                    (m) => m.LibrarySpiderwalkDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-spiderwalk-drill-form-page.component').then(
                    (m) => m.LibrarySpiderwalkDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-spiderwalk-drill-form-page.component').then(
                    (m) => m.LibrarySpiderwalkDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-spiderwalk-drill-form-page.component').then(
                    (m) => m.LibrarySpiderwalkDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'triad-shapes',
            loadComponent: () =>
              import('./infrastructure/library/library-triad-shapes-page.component').then(
                (m) => m.LibraryTriadShapesPageComponent,
              ),
          },
          {
            path: 'triad-shape-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-shape-drills-page.component').then(
                    (m) => m.LibraryTriadShapeDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-shape-drill-form-page.component').then(
                    (m) => m.LibraryTriadShapeDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-shape-drill-form-page.component').then(
                    (m) => m.LibraryTriadShapeDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-shape-drill-form-page.component').then(
                    (m) => m.LibraryTriadShapeDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'triad-drills',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-drills-page.component').then(
                    (m) => m.LibraryTriadDrillsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-drill-form-page.component').then(
                    (m) => m.LibraryTriadDrillFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-drill-form-page.component').then(
                    (m) => m.LibraryTriadDrillFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-triad-drill-form-page.component').then(
                    (m) => m.LibraryTriadDrillFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'scale-types',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-types-page.component').then(
                    (m) => m.LibraryScaleTypesPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-type-form-page.component').then(
                    (m) => m.LibraryScaleTypeFormPageComponent,
                  ),
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-type-form-page.component').then(
                    (m) => m.LibraryScaleTypeFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'scales',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-scales-page.component').then(
                    (m) => m.LibraryScalesPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-form-page.component').then(
                    (m) => m.LibraryScaleFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-detail-page.component').then(
                    (m) => m.LibraryScaleDetailPageComponent,
                  ),
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/library-scale-form-page.component').then(
                    (m) => m.LibraryScaleFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'checklist-templates',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/library-checklist-templates-page.component').then(
                    (m) => m.LibraryChecklistTemplatesPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/checklist-template-form-page.component').then(
                    (m) => m.ChecklistTemplateFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/checklist-template-form-page.component').then(
                    (m) => m.ChecklistTemplateFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/checklist-template-form-page.component').then(
                    (m) => m.ChecklistTemplateFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'metronome-presets',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/metronome-presets-page.component').then(
                    (m) => m.MetronomePresetsPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/metronome-preset-form-page.component').then(
                    (m) => m.MetronomePresetFormPageComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./infrastructure/library/metronome-preset-form-page.component').then(
                    (m) => m.MetronomePresetFormPageComponent,
                  ),
                data: { viewOnly: true },
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/metronome-preset-form-page.component').then(
                    (m) => m.MetronomePresetFormPageComponent,
                  ),
              },
            ],
          },
          {
            path: 'categories',
            children: [
              {
                path: '',
                loadComponent: () =>
                  import('./infrastructure/library/categories-page.component').then(
                    (m) => m.CategoriesPageComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./infrastructure/library/category-new-page.component').then(
                    (m) => m.CategoryNewPageComponent,
                  ),
              },
              {
                path: ':id/edit',
                loadComponent: () =>
                  import('./infrastructure/library/category-edit-page.component').then(
                    (m) => m.CategoryEditPageComponent,
                  ),
              },
            ],
          },
        ],
      },
    ],
  },
]
