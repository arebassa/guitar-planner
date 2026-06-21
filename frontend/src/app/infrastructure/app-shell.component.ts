import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Subscription } from 'rxjs'
import { Menubar } from 'primeng/menubar'
import type { MenuItem } from 'primeng/api'
import { PracticeExecutionComponent } from './practices/practice-execution.component'
import { PracticeExecutionPrototypeComponent } from './practices/practice-execution.prototype'
import { AppLayoutPrototypeComponent } from './app-layout.prototype'
import { ActivePracticeService } from '../application/active-practice.service'
import type { Practice } from '../domain/practice'

const isPrototype = new URLSearchParams(window.location.search).has('variant')
const isLayoutPrototype = new URLSearchParams(window.location.search).has('layout')

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    TranslatePipe,
    RouterOutlet,
    RouterLink,
    Menubar,
    PracticeExecutionComponent,
    PracticeExecutionPrototypeComponent,
    AppLayoutPrototypeComponent,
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

      .brand {
        font-size: 16px;
        font-weight: 700;
        letter-spacing: -0.2px;
        color: var(--header-text);
        text-decoration: none;
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
      }

      .exec-wrap {
        flex: 1;
      }
    `,
  ],
  template: `
    @if (isLayoutPrototype) {
      <app-layout-prototype />
    } @else if (activePractice() && isPrototype) {
      <div class="exec-wrap">
        <app-practice-execution-prototype
          [practice]="activePractice()!"
          (done)="onExecutionDone()"
        />
      </div>
    } @else if (activePractice()) {
      <div class="exec-wrap">
        <app-practice-execution [practice]="activePractice()!" (done)="onExecutionDone()" />
      </div>
    } @else {
      <div class="shell">
        <p-menubar [model]="menuItems" styleClass="app-menubar">
          <ng-template #start>
            <a routerLink="/dashboard" class="brand">🎸 {{ 'app.title' | translate }}</a>
          </ng-template>
        </p-menubar>
        <main class="page-content">
          <router-outlet />
        </main>
      </div>
    }
  `,
})
export class AppShellComponent implements OnInit, OnDestroy {
  private readonly activePracticeSvc = inject(ActivePracticeService)
  private readonly t = inject(TranslateService)
  private readonly cdr = inject(ChangeDetectorRef)

  readonly activePractice = this.activePracticeSvc.practice
  protected readonly isPrototype = isPrototype
  protected readonly isLayoutPrototype = isLayoutPrototype

  menuItems: MenuItem[] = []
  private translationSub?: Subscription

  ngOnInit(): void {
    if (isPrototype) {
      const stored = sessionStorage.getItem('protoActivePractice')
      if (stored) {
        this.activePracticeSvc.start(JSON.parse(stored) as Practice)
      }
    }

    const buildMenu = () => {
      this.menuItems = [
        { label: this.t.instant('nav.dashboard'), routerLink: '/dashboard' },
        { label: this.t.instant('nav.practices'), routerLink: '/practices' },
        { label: this.t.instant('nav.exercises'), routerLink: '/exercises' },
        { label: this.t.instant('nav.templates'), routerLink: '/templates' },
        { label: this.t.instant('nav.categories'), routerLink: '/categories' },
        { label: this.t.instant('nav.history'), routerLink: '/history' },
        { label: this.t.instant('nav.tips'), routerLink: '/tips' },
      ]
    }

    buildMenu()
    this.translationSub = this.t.onTranslationChange.subscribe(() => {
      buildMenu()
      this.cdr.markForCheck()
    })
  }

  ngOnDestroy(): void {
    this.translationSub?.unsubscribe()
  }

  onExecutionDone(): void {
    this.activePracticeSvc.end()
    sessionStorage.removeItem('protoActivePractice')
  }
}
