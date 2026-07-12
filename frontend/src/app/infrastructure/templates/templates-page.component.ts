import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { InputText } from 'primeng/inputtext'
import { TemplateService } from '../../application/template.service'
import { TemplateTableComponent } from './template-table.component'
import { TemplateListComponent } from './template-list.component'
import { TemplateDetailComponent } from './template-detail.component'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-templates-page',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    Button,
    ToggleSwitch,
    InputText,
    TemplateTableComponent,
    TemplateListComponent,
    TemplateDetailComponent,
  ],
  styles: [
    `
      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .header-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .page-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
      }
      .page-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .search-bar {
        margin-bottom: 8px;
      }
      .search-input {
        width: 100%;
        max-width: 320px;
      }
      .archived-toggle {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .desktop-only {
        display: none;
      }
      .mobile-only {
        display: block;
      }
      @media (min-width: 768px) {
        .desktop-only {
          display: block;
        }
        .mobile-only {
          display: none;
        }
      }
    `,
  ],
  template: `
    <div class="page-content">
      <div class="page-header">
        <div class="header-text">
          <h1 class="page-title">{{ 'template.title' | translate }}</h1>
          <p class="page-subtitle">{{ 'template.subtitle' | translate }}</p>
        </div>
        <p-button
          icon="pi pi-plus"
          [label]="'template.add' | translate"
          (onClick)="createTemplate()"
        />
      </div>

      @if (selected()) {
        <app-template-detail [template]="selected()!" (closed)="selected.set(null)" />
      } @else {
        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'template.search_placeholder' | translate"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>

        <div class="archived-toggle">
          <p-toggleswitch
            [(ngModel)]="showArchivedVal"
            (onChange)="toggleArchived()"
            inputId="tplArch"
          />
          <label
            for="tplArch"
            style="font-size:14px;color:var(--text-color-secondary);cursor:pointer"
          >
            {{ 'template.show_archived' | translate }}
          </label>
        </div>

        <div class="desktop-only">
          <app-template-table
            [templates]="filteredTemplates()"
            [emptyMessageKey]="emptyMessageKey()"
            (selected)="selected.set($event)"
            (editRequested)="onEdit($event)"
            (duplicated)="onDuplicate($event)"
            (archived)="onArchive($event)"
          />
        </div>
        <div class="mobile-only">
          <app-template-list
            [templates]="filteredTemplates()"
            [emptyMessageKey]="emptyMessageKey()"
            (selected)="selected.set($event)"
            (editRequested)="onEdit($event)"
            (duplicated)="onDuplicate($event)"
            (archived)="onArchive($event)"
          />
        </div>
      }
    </div>
  `,
})
export class TemplatesPageComponent implements OnInit {
  private readonly templateSvc = inject(TemplateService)
  private readonly router = inject(Router)

  templates = signal<PracticeTemplate[]>([])
  showArchived = signal(false)
  selected = signal<PracticeTemplate | null>(null)
  showArchivedVal = false
  searchQuery = signal('')

  readonly filteredTemplates = computed(() => {
    const query = this.searchQuery().trim().toLowerCase()
    if (!query) return this.templates()
    return this.templates().filter((t) => t.name.toLowerCase().includes(query))
  })

  readonly emptyMessageKey = computed(() =>
    this.searchQuery().trim() ? 'template.empty_filtered' : 'template.empty',
  )

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleArchived(): void {
    this.showArchived.set(this.showArchivedVal)
    this.load()
  }

  createTemplate(): void {
    void this.router.navigate(['/templates/new'])
  }

  onEdit(template: PracticeTemplate): void {
    void this.router.navigate(['/templates', template.id, 'edit'])
  }

  async onDuplicate(id: string): Promise<void> {
    await this.templateSvc.duplicate(id)
    await this.load()
  }

  async onArchive(id: string): Promise<void> {
    await this.templateSvc.archive(id)
    await this.load()
  }

  private async load(): Promise<void> {
    this.templates.set(await this.templateSvc.getAll(this.showArchived()))
  }
}
