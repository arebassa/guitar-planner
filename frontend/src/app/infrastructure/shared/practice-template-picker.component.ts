import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { Button } from 'primeng/button'
import { Dialog } from 'primeng/dialog'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Tag } from 'primeng/tag'
import { TemplateService } from '../../application/template.service'
import type { PracticeTemplate } from '../../domain/template'

@Component({
  selector: 'app-practice-template-picker',
  standalone: true,
  providers: [MessageService],
  imports: [FormsModule, TranslatePipe, Dialog, Button, InputText, Message, Skeleton, Tag],
  styles: [
    `
      .picker-search {
        width: 100%;
      }

      .picker-search .search-input {
        width: 100%;
      }

      .duration-filter {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .duration-chip {
        padding: 4px 14px;
        border-radius: 16px;
        border: 1px solid var(--surface-border);
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .duration-chip:hover:not(.duration-chip--active) {
        border-color: var(--primary-color);
        color: var(--text-color);
      }

      .duration-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
        font-weight: 600;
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

      .template-card__blocks {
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
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onDialogVisibilityChange($event)"
      [header]="'practice_template.picker.title' | translate"
      [modal]="true"
      [closable]="true"
      [draggable]="false"
      appendTo="body"
      [style]="{ width: '600px', maxWidth: '95vw' }"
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
          [placeholder]="'practice_template.picker.search_placeholder' | translate"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
        />
      </div>

      @if (availableDurations().length > 1) {
        <div class="duration-filter">
          @for (dur of availableDurations(); track dur) {
            <button
              type="button"
              class="duration-chip"
              [class.duration-chip--active]="selectedDurations().has(dur)"
              (click)="toggleDuration(dur)"
            >
              {{ dur }} min
            </button>
          }
        </div>
      }

      @if (loading()) {
        <div class="picker-skeletons">
          <p-skeleton height="100px" styleClass="w-full" />
          <p-skeleton height="100px" styleClass="w-full" />
          <p-skeleton height="100px" styleClass="w-full" />
        </div>
      } @else if (loadError()) {
        <p-message severity="error" [text]="'practice_template.picker.load_error' | translate" />
      } @else if (filteredTemplates().length === 0) {
        <p-message
          severity="info"
          [text]="
            allTemplates().length === 0
              ? ('practice_template.picker.empty' | translate)
              : ('practice_template.picker.empty_filtered' | translate)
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
                <p-tag
                  class="duration-badge"
                  [value]="template.totalDurationMinutes + ' min'"
                  severity="secondary"
                />
              </div>
              <ul class="template-card__blocks">
                @for (block of template.blocks; track block.id) {
                  <li>
                    {{ block.mode === 'pinned' ? block.exerciseName : block.categoryName }} —
                    {{ block.durationPercent }}%
                  </li>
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
          [label]="'practice_template.picker.select' | translate"
          [disabled]="selectedTemplate() === null"
          (onClick)="confirmSelection()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class PracticeTemplatePickerComponent implements OnInit {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly selected = output<PracticeTemplate>()

  private readonly templateService = inject(TemplateService)

  readonly allTemplates = signal<PracticeTemplate[]>([])
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly searchQuery = signal('')
  readonly selectedDurations = signal<Set<number>>(new Set())
  readonly selectedTemplate = signal<PracticeTemplate | null>(null)

  readonly availableDurations = computed<number[]>(() =>
    [...new Set(this.allTemplates().map((t) => t.totalDurationMinutes))].sort((a, b) => a - b),
  )

  readonly filteredTemplates = computed<PracticeTemplate[]>(() => {
    let list = this.allTemplates()
    if (this.selectedDurations().size > 0) {
      list = list.filter((t) => this.selectedDurations().has(t.totalDurationMinutes))
    }
    const q = this.searchQuery().trim().toLowerCase()
    if (q) {
      list = list.filter((t) => t.name.toLowerCase().includes(q))
    }
    return list
  })

  async ngOnInit(): Promise<void> {
    await this.loadTemplates()
  }

  private async loadTemplates(): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const data = await this.templateService.getAll()
      this.allTemplates.set(
        data.map((t) => ({ ...t, blocks: [...t.blocks].sort((a, b) => a.order - b.order) })),
      )
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  toggleDuration(dur: number): void {
    this.selectedDurations.update((s) => {
      const next = new Set(s)
      next.has(dur) ? next.delete(dur) : next.add(dur)
      return next
    })
  }

  selectTemplate(template: PracticeTemplate): void {
    if (this.selectedTemplate()?.id === template.id) {
      this.selectedTemplate.set(null)
    } else {
      this.selectedTemplate.set(template)
    }
  }

  confirmSelection(): void {
    const tpl = this.selectedTemplate()
    if (!tpl) return
    this.selected.emit(tpl)
    this.close()
  }

  close(): void {
    this.searchQuery.set('')
    this.selectedDurations.set(new Set())
    this.selectedTemplate.set(null)
    this.visibleChange.emit(false)
  }

  onDialogVisibilityChange(value: boolean): void {
    if (!value) this.close()
    else this.visibleChange.emit(true)
  }
}
