import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { TemplateService } from '../../application/template.service'
import { TemplateListComponent } from './template-list.component'
import { TemplateFormComponent } from './template-form.component'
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
    TemplateFormComponent,
    TemplateDetailComponent,
  ],
  template: `
    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'template.title' | translate }}</h1>
        <p-button
          [label]="
            (showForm() || templateBeingEdited() ? 'template.cancel' : 'template.add') | translate
          "
          [severity]="showForm() || templateBeingEdited() ? 'secondary' : 'primary'"
          [outlined]="!!(showForm() || templateBeingEdited())"
          (onClick)="toggleOrCancelForm()"
        />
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

      @if (showForm() || templateBeingEdited()) {
        <app-template-form
          [templateToEdit]="templateBeingEdited()"
          (saved)="onSave($event)"
          (cancelled)="cancelForm()"
        />
      }

      @if (!templateBeingEdited()) {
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
  templateBeingEdited = signal<PracticeTemplate | null>(null)
  showArchivedVal = false

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleArchived(): void {
    this.showArchived.set(this.showArchivedVal)
    this.load()
  }

  onEdit(template: PracticeTemplate): void {
    this.templateBeingEdited.set(template)
    this.showForm.set(false)
    this.selected.set(null)
  }

  toggleOrCancelForm(): void {
    if (this.showForm() || this.templateBeingEdited()) {
      this.cancelForm()
    } else {
      this.showForm.set(true)
    }
  }

  cancelForm(): void {
    this.showForm.set(false)
    this.templateBeingEdited.set(null)
  }

  async onSave(input: Parameters<TemplateService['create']>[0]): Promise<void> {
    const editing = this.templateBeingEdited()
    if (editing) {
      await this.templateSvc.update(editing.id, input)
      this.templateBeingEdited.set(null)
    } else {
      await this.templateSvc.create(input)
      this.showForm.set(false)
    }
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
