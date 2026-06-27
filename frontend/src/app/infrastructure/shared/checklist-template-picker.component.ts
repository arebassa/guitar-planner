import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { Button } from 'primeng/button'
import { Dialog } from 'primeng/dialog'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import type { ChecklistTemplate } from '../../domain/checklist-template'

@Component({
  selector: 'app-checklist-template-picker',
  standalone: true,
  providers: [MessageService],
  imports: [FormsModule, TranslatePipe, Dialog, Button, InputText, Message, Skeleton, Toast],
  styles: [
    `
      .picker-search {
        width: 100%;
      }

      .picker-search .search-input {
        width: 100%;
      }

      .picker-skeletons {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .template-cards {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .template-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-ground);
        cursor: pointer;
        width: 100%;
        text-align: left;
        font-family: inherit;
        transition:
          border-color 0.15s,
          background 0.15s;
      }

      .template-card:hover:not(.template-card--selected) {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }

      .template-card--selected {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
      }

      .template-card__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      .template-card__name {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        line-height: 1.3;
      }

      .template-card__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .template-tag {
        font-size: 11px;
        border-radius: 10px;
        padding: 1px 8px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
      }

      .template-card__preview {
        margin: 0;
        padding-left: 16px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        line-height: 1.6;
      }

      @media (max-width: 479px) {
        .template-card {
          border-radius: 6px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onDialogVisibilityChange($event)"
      [header]="'library.checklist_template.picker.title' | translate"
      [modal]="true"
      [closable]="true"
      [draggable]="false"
      [style]="{ width: '560px', maxWidth: '95vw' }"
      [contentStyle]="{
        maxHeight: '60vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }"
    >
      <div class="picker-search">
        <input
          pInputText
          class="search-input"
          [placeholder]="'library.checklist_template.picker.search_placeholder' | translate"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
        />
      </div>

      @if (loading()) {
        <div class="picker-skeletons">
          <p-skeleton height="80px" styleClass="w-full" />
          <p-skeleton height="80px" styleClass="w-full" />
          <p-skeleton height="80px" styleClass="w-full" />
        </div>
      } @else if (loadError()) {
        <p-message
          severity="error"
          [text]="'library.checklist_template.picker.load_error' | translate"
        />
      } @else if (filteredTemplates().length === 0) {
        <p-message
          severity="info"
          [text]="
            allTemplates().length === 0
              ? ('library.checklist_template.picker.empty' | translate)
              : ('library.checklist_template.picker.empty_filtered' | translate)
          "
        />
      } @else {
        <div class="template-cards">
          @for (template of filteredTemplates(); track template.id) {
            <button
              type="button"
              class="template-card"
              [class.template-card--selected]="selectedTemplate()?.id === template.id"
              (click)="selectTemplate(template)"
            >
              <div class="template-card__header">
                <span class="template-card__name">{{ template.name }}</span>
                @if (template.tags.length > 0) {
                  <div class="template-card__tags">
                    @for (tag of template.tags; track tag) {
                      <span class="template-tag">{{ tag }}</span>
                    }
                  </div>
                }
              </div>
              <ul class="template-card__preview">
                @for (item of template.items; track $index) {
                  <li>{{ item }}</li>
                }
              </ul>
            </button>
          }
        </div>
      }

      <ng-template #footer>
        <p-button
          [text]="true"
          severity="secondary"
          [label]="'action.cancel' | translate"
          (onClick)="close()"
        />
        <p-button
          [label]="'library.checklist_template.picker.import' | translate"
          [disabled]="selectedTemplate() === null"
          (onClick)="importTemplate()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class ChecklistTemplatePickerComponent implements OnInit {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly imported = output<string[]>()

  private readonly service = inject(ChecklistTemplateService)

  readonly allTemplates = signal<ChecklistTemplate[]>([])
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTemplate = signal<ChecklistTemplate | null>(null)

  readonly filteredTemplates = computed<ChecklistTemplate[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    if (!q) return this.allTemplates()
    return this.allTemplates().filter((t) => t.name.toLowerCase().includes(q))
  })

  async ngOnInit(): Promise<void> {
    await this.loadTemplates()
  }

  private async loadTemplates(): Promise<void> {
    this.loading.set(true)
    try {
      const data = await this.service.getAll()
      this.allTemplates.set(data)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  selectTemplate(template: ChecklistTemplate): void {
    if (this.selectedTemplate()?.id === template.id) {
      this.selectedTemplate.set(null)
    } else {
      this.selectedTemplate.set(template)
    }
  }

  importTemplate(): void {
    const tpl = this.selectedTemplate()
    if (!tpl) return
    this.imported.emit([...tpl.items])
    this.close()
  }

  close(): void {
    this.searchQuery.set('')
    this.selectedTemplate.set(null)
    this.visibleChange.emit(false)
  }

  onDialogVisibilityChange(value: boolean): void {
    if (!value) this.close()
    else this.visibleChange.emit(true)
  }
}
