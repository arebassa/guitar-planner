import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core'
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Subscription } from 'rxjs'
import { filter } from 'rxjs/operators'
import { Menubar } from 'primeng/menubar'
import type { MenuItem } from 'primeng/api'

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [TranslatePipe, RouterOutlet, RouterLink, Menubar],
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
        font-size: 22px;
        font-weight: 700;
        letter-spacing: -0.3px;
        color: var(--primary-color);
        text-decoration: none;
        display: flex;
        align-items: center;
        white-space: nowrap;
        padding-right: 24px;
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
    <div class="shell">
      <p-menubar [model]="menuItems" styleClass="app-menubar">
        <ng-template #start>
          <a routerLink="/dashboard" class="brand">{{ 'app.title' | translate }}</a>
        </ng-template>
      </p-menubar>
      <main class="main-outlet">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppShellComponent implements OnInit, OnDestroy {
  private readonly t = inject(TranslateService)
  private readonly router = inject(Router)
  private readonly cdr = inject(ChangeDetectorRef)

  menuItems: MenuItem[] = []
  private subs = new Subscription()

  ngOnInit(): void {
    this.buildMenu()
    this.subs.add(
      this.t.onTranslationChange.subscribe(() => {
        this.buildMenu()
        this.cdr.markForCheck()
      }),
    )
    this.subs.add(
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
        this.buildMenu()
        this.cdr.markForCheck()
      }),
    )
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe()
  }

  private isActive(url: string): boolean {
    return this.router.url === url || this.router.url.startsWith(url + '/')
  }

  private groupActive(...urls: string[]): boolean {
    return urls.some((u) => this.isActive(u))
  }

  private buildMenu(): void {
    const i = (key: string) => this.t.instant(key)
    const sc = (active: boolean) => (active ? 'nav-active' : '')
    this.menuItems = [
      {
        label: i('nav.dashboard'),
        routerLink: '/dashboard',
        styleClass: sc(this.isActive('/dashboard')),
      },
      {
        label: i('nav.practice'),
        styleClass: sc(this.groupActive('/practices', '/history')),
        items: [
          { label: i('nav.session'), routerLink: '/practices' },
          { label: i('nav.quick_practice'), routerLink: '/practices/quick' },
          { label: i('nav.history_stats'), routerLink: '/history' },
        ],
      },
      {
        label: i('nav.plan'),
        styleClass: sc(this.groupActive('/templates', '/categories', '/calendar')),
        items: [
          { label: i('nav.calendar'), routerLink: '/calendar' },
          { label: i('nav.templates'), routerLink: '/templates' },
          { label: i('nav.categories'), routerLink: '/categories' },
        ],
      },
      {
        label: i('nav.library'),
        styleClass: sc(this.groupActive('/exercises', '/library', '/tips')),
        items: [
          { label: i('nav.exercises'), routerLink: '/exercises' },
          {
            label: i('nav.library_group_chords'),
            items: [
              { label: i('nav.chords'), routerLink: '/library/chords' },
              { label: i('nav.strumming_patterns'), routerLink: '/library/strumming-patterns' },
              { label: i('nav.chord_progressions'), routerLink: '/library/chord-progressions' },
            ],
          },
          {
            label: i('nav.library_group_scales'),
            items: [
              { label: i('nav.scale_types'), routerLink: '/library/scale-types' },
              { label: i('nav.scales'), routerLink: '/library/scales' },
            ],
          },
          {
            label: i('nav.library_group_triads'),
            items: [
              { label: i('nav.triad_shapes'), routerLink: '/library/triad-shapes' },
              { label: i('nav.triad_shape_drills'), routerLink: '/library/triad-shape-drills' },
              { label: i('nav.triad_drills'), routerLink: '/library/triad-drills' },
            ],
          },
          {
            label: i('nav.library_group_fretboard'),
            items: [
              { label: i('nav.fretboard_drills'), routerLink: '/library/fretboard-drills' },
              { label: i('nav.sweep_drills'), routerLink: '/library/sweep-drills' },
              { label: i('nav.degrees_drills'), routerLink: '/library/degrees-drills' },
              { label: i('nav.spiderwalk_drills'), routerLink: '/library/spiderwalk-drills' },
            ],
          },
          {
            label: i('nav.library_group_resources'),
            items: [
              { label: i('nav.books'), routerLink: '/library/books' },
              { label: i('nav.checklist_templates'), routerLink: '/library/checklist-templates' },
              { label: i('nav.tips'), routerLink: '/tips' },
            ],
          },
        ],
      },
      {
        label: i('nav.metronome'),
        styleClass: sc(this.groupActive('/metronome')),
        items: [
          { label: i('nav.metronome_presets'), routerLink: '/metronome/presets' },
          { label: i('nav.metronome_settings'), routerLink: '/metronome/settings' },
        ],
      },
      {
        label: i('nav.settings'),
        routerLink: '/settings',
        styleClass: sc(this.isActive('/settings')),
      },
    ]
  }
}
