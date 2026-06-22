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
import { ThemeService } from '../application/theme.service'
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

      .main-outlet {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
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
        <main class="main-outlet">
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
  private readonly themeSvc = inject(ThemeService)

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

    this.buildMenu()
    this.translationSub = this.t.onTranslationChange.subscribe(() => {
      this.buildMenu()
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

  private buildMenu(): void {
    const i = (key: string) => this.t.instant(key)
    this.menuItems = [
      { label: i('nav.dashboard'), routerLink: '/dashboard' },
      {
        label: i('nav.practice'),
        items: [
          { label: i('nav.session'), routerLink: '/practices' },
          { label: i('nav.history_stats'), routerLink: '/history' },
        ],
      },
      {
        label: i('nav.plan'),
        items: [
          { label: i('nav.templates'), routerLink: '/templates' },
          { label: i('nav.categories'), routerLink: '/categories' },
        ],
      },
      {
        label: i('nav.library'),
        items: [
          { label: i('nav.exercises'), routerLink: '/exercises' },
          { label: i('nav.chords'), routerLink: '/library/chords' },
          { label: i('nav.strumming_patterns'), routerLink: '/library/strumming-patterns' },
          { label: i('nav.chord_progressions'), routerLink: '/library/chord-progressions' },
          { label: i('nav.tips'), routerLink: '/tips' },
        ],
      },
      {
        label: i('nav.settings'),
        items: [
          {
            label: i('nav.appearance'),
            icon: this.themeSvc.isDark() ? 'pi pi-sun' : 'pi pi-moon',
            command: () => {
              this.themeSvc.toggle()
              this.buildMenu()
              this.cdr.markForCheck()
            },
          },
        ],
      },
    ]
  }
}
