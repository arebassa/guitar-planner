import { Component, OnInit, inject } from '@angular/core'
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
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
    RouterLinkActive,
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
        text-decoration: none;
        cursor: pointer;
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
        <nav class="topnav">
          <div class="brand">🎸 {{ 'app.title' | translate }}</div>
          <div class="nav-tabs">
            <a routerLink="/dashboard" routerLinkActive="active" class="tab">
              {{ 'nav.dashboard' | translate }}
            </a>
            <a routerLink="/practices" routerLinkActive="active" class="tab">
              {{ 'nav.practices' | translate }}
            </a>
            <a
              routerLink="/exercises"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: false }"
              class="tab"
            >
              {{ 'nav.exercises' | translate }}
            </a>
            <a routerLink="/templates" routerLinkActive="active" class="tab">
              {{ 'nav.templates' | translate }}
            </a>
            <a routerLink="/categories" routerLinkActive="active" class="tab">
              {{ 'nav.categories' | translate }}
            </a>
            <a routerLink="/history" routerLinkActive="active" class="tab">
              {{ 'nav.history' | translate }}
            </a>
            <a routerLink="/tips" routerLinkActive="active" class="tab">
              {{ 'nav.tips' | translate }}
            </a>
          </div>
        </nav>
        <main class="page-content">
          <router-outlet />
        </main>
      </div>
    }
  `,
})
export class AppShellComponent implements OnInit {
  private readonly activePracticeSvc = inject(ActivePracticeService)

  readonly activePractice = this.activePracticeSvc.practice
  protected readonly isPrototype = isPrototype
  protected readonly isLayoutPrototype = isLayoutPrototype

  ngOnInit(): void {
    if (isPrototype) {
      const stored = sessionStorage.getItem('protoActivePractice')
      if (stored) {
        this.activePracticeSvc.start(JSON.parse(stored) as Practice)
      }
    }
  }

  onExecutionDone(): void {
    this.activePracticeSvc.end()
    sessionStorage.removeItem('protoActivePractice')
  }
}
