import { Component, computed, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { MessageService } from 'primeng/api'
import { Button } from 'primeng/button'
import { Dialog } from 'primeng/dialog'
import { InputText } from 'primeng/inputtext'
import { PracticeService } from '../../application/practice.service'
import type { PracticeTemplate } from '../../domain/template'
import { PracticeTemplatePickerComponent } from '../shared/practice-template-picker.component'
import { generationErrorKey } from './generation-error'

interface SingleSlot {
  templateId: string
  templateName: string
  label: string
}

@Component({
  selector: 'app-single-date-generate-dialog',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Dialog, Button, InputText, PracticeTemplatePickerComponent],
  styles: [
    `
      .slots-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .slots-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }

      .slot-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .template-picker-btn {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-family: inherit;
        font-size: var(--text-base);
        cursor: pointer;
        transition: border-color 0.15s;
      }

      .template-picker-btn:hover {
        border-color: var(--primary-color);
      }

      .template-picker-btn--empty .template-picker-btn__text {
        color: var(--text-color-secondary);
      }

      .template-picker-btn__text {
        flex: 1;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .template-picker-btn__icon {
        color: var(--text-color-secondary);
        font-size: 12px;
        flex-shrink: 0;
      }

      .slot-label-input {
        width: 110px;
        flex-shrink: 0;
      }

      @media (max-width: 479px) {
        .slot-row {
          flex-wrap: wrap;
        }

        .slot-label-input {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="onDialogVisibilityChange($event)"
      [header]="'calendar.single_generate.title' | translate: { date: formattedDate() }"
      [modal]="true"
      [closable]="true"
      [draggable]="false"
      [style]="{ width: '440px', maxWidth: '95vw' }"
    >
      <div class="slots-section">
        <span class="slots-label">{{ 'calendar.bulk_generate.slots' | translate }}</span>

        @for (slot of slots(); track $index; let i = $index) {
          <div class="slot-row">
            <button
              type="button"
              class="template-picker-btn"
              [class.template-picker-btn--empty]="!slot.templateId"
              (click)="openPicker(i)"
            >
              <span class="template-picker-btn__text">
                {{
                  slot.templateId
                    ? slot.templateName
                    : ('practice_template.picker.choose' | translate)
                }}
              </span>
              <i class="pi pi-search template-picker-btn__icon"></i>
            </button>

            <input
              pInputText
              class="slot-label-input"
              [ngModel]="slot.label"
              (ngModelChange)="updateSlotLabel(i, $event)"
              [placeholder]="'calendar.schedule_dialog.label_placeholder' | translate"
            />

            @if (i < outputSlots().length) {
              <p-button
                [text]="true"
                severity="danger"
                icon="pi pi-times"
                [attr.aria-label]="'action.remove' | translate"
                (onClick)="removeSlot(i)"
              />
            }
          </div>
        }
      </div>

      <app-practice-template-picker
        [visible]="pickerVisible()"
        (visibleChange)="pickerVisible.set($event)"
        (selected)="onTemplateSelected($event)"
      />

      <ng-template #footer>
        <p-button
          [text]="true"
          severity="secondary"
          [label]="'action.cancel' | translate"
          (onClick)="close()"
        />
        <p-button
          [label]="'calendar.single_generate.generate' | translate"
          [disabled]="!canGenerate()"
          [loading]="saving()"
          (onClick)="onSave()"
        />
      </ng-template>
    </p-dialog>
  `,
})
export class SingleDateGenerateDialogComponent {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly date = input.required<string | null>()
  readonly generated = output<void>()

  private readonly practiceSvc = inject(PracticeService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  // Ghost row is always the last item in slots(); outputSlots() is the real rows
  readonly slots = signal<SingleSlot[]>([{ templateId: '', templateName: '', label: '' }])
  readonly pickerVisible = signal(false)
  readonly activeSlotIndex = signal<number | null>(null)
  readonly saving = signal(false)

  readonly outputSlots = computed<SingleSlot[]>(() => this.slots().slice(0, -1))

  readonly formattedDate = computed<string>(() => {
    const d = this.date()
    if (!d) return ''
    return new Date(d + 'T00:00:00').toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  })

  readonly canGenerate = computed<boolean>(
    () => this.date() !== null && this.outputSlots().some((s) => s.templateId !== ''),
  )

  openPicker(i: number): void {
    this.activeSlotIndex.set(i)
    this.pickerVisible.set(true)
  }

  onTemplateSelected(template: PracticeTemplate): void {
    const idx = this.activeSlotIndex()
    if (idx === null) return
    this.slots.update((list) => {
      const updated = list.map((s, i) =>
        i === idx ? { ...s, templateId: template.id, templateName: template.name } : s,
      )
      // Ghost row was filled → append a new ghost
      if (idx === list.length - 1) {
        updated.push({ templateId: '', templateName: '', label: '' })
      }
      return updated
    })
    this.activeSlotIndex.set(null)
  }

  updateSlotLabel(i: number, value: string): void {
    this.slots.update((list) => list.map((s, idx) => (idx === i ? { ...s, label: value } : s)))
  }

  removeSlot(i: number): void {
    if (i >= this.outputSlots().length) return
    this.slots.update((list) => list.filter((_, idx) => idx !== i))
  }

  async onSave(): Promise<void> {
    if (!this.canGenerate()) return
    this.saving.set(true)
    try {
      const apiSlots = this.outputSlots()
        .filter((s) => s.templateId !== '')
        .map((s) => ({
          date: this.date()!,
          templateId: s.templateId,
          label: s.label || null,
        }))
      await this.practiceSvc.bulkGenerate(apiSlots)
      this.generated.emit()
      this.close()
    } catch (err) {
      console.error('[SingleDateGenerateDialog] onSave error:', err)
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant(generationErrorKey(err, 'calendar.bulk_generate.error')),
      })
      this.saving.set(false)
    }
  }

  close(): void {
    this.slots.set([{ templateId: '', templateName: '', label: '' }])
    this.activeSlotIndex.set(null)
    this.pickerVisible.set(false)
    this.saving.set(false)
    this.visibleChange.emit(false)
  }

  onDialogVisibilityChange(value: boolean): void {
    if (!value) this.close()
    else this.visibleChange.emit(true)
  }
}
