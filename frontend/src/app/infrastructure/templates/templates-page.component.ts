import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { TemplateService } from '../../application/template.service'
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
    TemplateListComponent,
    TemplateDetailComponent,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'template.title' | translate }}</h1>
        <p-button [label]="'template.add' | translate" (onClick)="createTemplate()" />
      </div>

      <div style="display:flex;align-items:center;gap:8px">
        <p-toggleswitch
          [(ngModel)]="showArchivedVal"
          (onChange)="toggleArchived()"
          inputId="tplArch"
        />
        <label for="tplArch" style="font-size:14px;color:var(--text-secondary);cursor:pointer">
          {{ 'template.show_archived' | translate }}
        </label>
      </div>

      @if (selected()) {
        <app-template-detail [template]="selected()!" (closed)="selected.set(null)" />
      } @else {
        <app-template-list
          [templates]="templates()"
          (selected)="selected.set($event)"
          (editRequested)="onEdit($event)"
          (duplicated)="onDuplicate($event)"
          (archived)="onArchive($event)"
        />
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
