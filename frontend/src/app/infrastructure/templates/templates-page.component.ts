import { Component, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { TemplateService } from '../../application/template.service'
import { TemplateListComponent } from './template-list.component'
import { TemplateFormComponent } from './template-form.component'
import { TemplateDetailComponent } from './template-detail.component'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-templates-page',
  standalone: true,
  imports: [TranslatePipe, TemplateListComponent, TemplateFormComponent, TemplateDetailComponent],
  template: `
    <div>
      <h2>{{ 'template.title' | translate }}</h2>

      <label>
        <input type="checkbox" [checked]="showArchived()" (change)="toggleArchived()" />
        {{ 'template.show_archived' | translate }}
      </label>

      <button (click)="showForm.set(!showForm())">
        {{ (showForm() ? 'template.cancel' : 'template.add') | translate }}
      </button>

      @if (showForm()) {
        <app-template-form (saved)="onCreate($event)" (cancelled)="showForm.set(false)" />
      }

      @if (selected()) {
        <app-template-detail [template]="selected()!" (closed)="selected.set(null)" />
      } @else {
        <app-template-list
          [templates]="templates()"
          (selected)="selected.set($event)"
          (duplicated)="onDuplicate($event)"
          (archived)="onArchive($event)"
        />
      }
    </div>
  `,
})
export class TemplatesPageComponent implements OnInit {
  private readonly templateSvc = inject(TemplateService)

  templates = signal<PracticeTemplate[]>([])
  showForm = signal(false)
  showArchived = signal(false)
  selected = signal<PracticeTemplate | null>(null)

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleArchived(): void {
    this.showArchived.update((v) => !v)
    this.load()
  }

  async onCreate(input: Parameters<TemplateService['create']>[0]): Promise<void> {
    await this.templateSvc.create(input)
    this.showForm.set(false)
    await this.load()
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
