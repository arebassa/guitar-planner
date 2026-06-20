import { Component, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { CategoriesPageComponent } from './infrastructure/categories/categories-page.component'
import { ExercisesPageComponent } from './infrastructure/exercises/exercises-page.component'
import { TemplatesPageComponent } from './infrastructure/templates/templates-page.component'
import { PracticeStackComponent } from './infrastructure/practices/practice-stack.component'
import { PracticeExecutionComponent } from './infrastructure/practices/practice-execution.component'
import { PracticeExecutionPrototypeComponent } from './infrastructure/practices/practice-execution.prototype'
import { PracticeHistoryComponent } from './infrastructure/practices/practice-history.component'
import { TipsPageComponent } from './infrastructure/tips/tips-page.component'
import { DashboardComponent } from './infrastructure/dashboard/dashboard.component'
import { AppLayoutPrototypeComponent } from './infrastructure/app-layout.prototype'
import { ExercisePrintComponent } from './infrastructure/exercises/exercise-print.component'
import type { Practice } from './domain/practice'

type View =
  | 'dashboard'
  | 'categories'
  | 'exercises'
  | 'templates'
  | 'practices'
  | 'history'
  | 'tips'

// PROTOTYPE gates — remove when prototypes are resolved
const isPrototype = new URLSearchParams(window.location.search).has('variant')
const isLayoutPrototype = new URLSearchParams(window.location.search).has('layout')

// Print route: /print/exercise/:id
const _printMatch = window.location.pathname.match(/^\/print\/exercise\/(.+)$/)
const isPrintRoute = !!_printMatch
const printExerciseId = _printMatch?.[1] ?? null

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
    PracticeExecutionPrototypeComponent,
    PracticeHistoryComponent,
    TipsPageComponent,
    DashboardComponent,
    AppLayoutPrototypeComponent,
    ExercisePrintComponent,
  ],
  styles: [
    `
      :host {
        display: block;
      }

      .shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }

      /* ── TOP NAV ── */
      .topnav {
        background: var(--header-bg);
        color: var(--header-text);
        display: flex;
        align-items: center;
        gap: 24px;
        padding: 0 24px;
        height: 56px;
        position: sticky;
        top: 0;
        z-index: 100;
      }
      .brand {
        font-size: 16px;
        font-weight: 700;
        letter-spacing: -0.2px;
        color: var(--header-text);
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .nav-tabs {
        display: flex;
        gap: 2px;
      }
      .tab {
        padding: 6px 14px;
        border-radius: var(--radius-sm);
        background: none;
        border: none;
        color: var(--header-muted);
        font-size: 14px;
        font-weight: 500;
        transition:
          background 0.13s,
          color 0.13s;
      }
      .tab:hover {
        background: rgba(255, 255, 255, 0.08);
        color: var(--header-text);
      }
      .tab.active {
        background: rgba(193, 125, 60, 0.28);
        color: #f5c89a;
      }

      /* ── EXECUTION (full screen, no nav) ── */
      .exec-wrap {
        flex: 1;
      }
    `,
  ],
  template: `
    @if (isPrintRoute) {
      <app-exercise-print [exerciseId]="printExerciseId!" />
    } @else if (isLayoutPrototype) {
      <app-layout-prototype />
    } @else if (activePractice() && isPrototype) {
      <app-practice-execution-prototype [practice]="activePractice()!" (done)="onExecutionDone()" />
    } @else if (activePractice()) {
      <app-practice-execution [practice]="activePractice()!" (done)="onExecutionDone()" />
    } @else {
      <div class="shell">
        <nav class="topnav">
          <div class="brand">🎸 {{ 'app.title' | translate }}</div>
          <div class="nav-tabs">
            <button
              class="tab"
              [class.active]="view() === 'dashboard'"
              (click)="navigateTo('dashboard')"
            >
              {{ 'nav.dashboard' | translate }}
            </button>
            <button
              class="tab"
              [class.active]="view() === 'practices'"
              (click)="navigateTo('practices')"
            >
              {{ 'nav.practices' | translate }}
            </button>
            <button
              class="tab"
              [class.active]="view() === 'exercises'"
              (click)="navigateTo('exercises')"
            >
              {{ 'nav.exercises' | translate }}
            </button>
            <button
              class="tab"
              [class.active]="view() === 'templates'"
              (click)="navigateTo('templates')"
            >
              {{ 'nav.templates' | translate }}
            </button>
            <button
              class="tab"
              [class.active]="view() === 'categories'"
              (click)="navigateTo('categories')"
            >
              {{ 'nav.categories' | translate }}
            </button>
            <button
              class="tab"
              [class.active]="view() === 'history'"
              (click)="navigateTo('history')"
            >
              {{ 'nav.history' | translate }}
            </button>
            <button class="tab" [class.active]="view() === 'tips'" (click)="navigateTo('tips')">
              {{ 'nav.tips' | translate }}
            </button>
          </div>
        </nav>
        <main class="page-content">
          @if (view() === 'dashboard') {
            <app-dashboard
              (startExecution)="onStartExecution($event)"
              (goToPractices)="navigateTo('practices')"
            />
          } @else if (view() === 'categories') {
            <app-categories-page />
          } @else if (view() === 'exercises') {
            <app-exercises-page />
          } @else if (view() === 'templates') {
            <app-templates-page />
          } @else if (view() === 'history') {
            <app-practice-history />
          } @else if (view() === 'tips') {
            <app-tips-page />
          } @else {
            <app-practice-stack (startExecution)="onStartExecution($event)" />
          }
        </main>
      </div>
    }
  `,
})
export class AppComponent implements OnInit {
  readonly view = signal<View>('dashboard')
  readonly activePractice = signal<Practice | null>(null)
  protected readonly isPrototype = isPrototype
  protected readonly isLayoutPrototype = isLayoutPrototype
  protected readonly isPrintRoute = isPrintRoute
  protected readonly printExerciseId = printExerciseId

  constructor() {
    inject(TranslateService).use('es')
  }

  ngOnInit(): void {
    if (isPrototype) {
      const stored = sessionStorage.getItem('protoActivePractice')
      if (stored) {
        this.activePractice.set(JSON.parse(stored) as Practice)
        this.view.set('practices')
      }
    }
  }

  navigateTo(v: View): void {
    this.activePractice.set(null)
    sessionStorage.removeItem('protoActivePractice')
    this.view.set(v)
  }

  onStartExecution(practice: Practice): void {
    this.activePractice.set(practice)
  }

  onExecutionDone(): void {
    this.activePractice.set(null)
    sessionStorage.removeItem('protoActivePractice')
  }
}
