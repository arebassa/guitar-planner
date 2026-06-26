import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { MessageService } from 'primeng/api'
import { ScaleTypeService } from '../../application/scale-type.service'
import type { ScaleTypeWithCount } from '../../domain/scale'
import { INTERVAL_LABELS, previewNotes } from '../../domain/scale'

// Semitone index for each interval label (index in INTERVAL_LABELS → semitone value)
// 1→0, b2→1, 2→2, b3→3, 3→4, 4→5, #4→6, 5→7, b6→8, 6→9, b7→10, 7→11
const SEMITONES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

@Component({
  selector: 'app-library-scale-type-form-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, InputText, Message, Toast, Skeleton],
  providers: [MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        flex: 1;
        text-align: center;
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
        max-width: 600px;
      }
      .section-card {
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
      }
      .section-title {
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
        margin-bottom: 12px;
      }
      .field-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .field-label {
        font-size: 0.85rem;
        color: var(--text-color-secondary);
        font-weight: 500;
      }
      .interval-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .interval-chip-btn {
        padding: 5px 14px;
        border-radius: 999px;
        font-size: 0.85rem;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color-secondary);
        transition: all 0.15s;
        font-weight: 500;
        font-family: inherit;
      }
      .interval-chip-btn.active {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
      }
      .interval-chip-btn.root-fixed {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
        cursor: default;
        opacity: 0.85;
      }
      .preview-box {
        margin-top: 4px;
        padding: 10px 14px;
        border-radius: 8px;
        background: var(--surface-ground);
        font-size: 1rem;
        font-weight: 600;
        color: var(--primary-color);
        letter-spacing: 0.02em;
        min-height: 42px;
      }
      .error-msg {
        font-size: 0.82rem;
        color: var(--red-400, #f87171);
        margin-top: 4px;
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          [ariaLabel]="'action.back' | translate"
          (onClick)="navigateBack()"
        />
        <h1>
          {{ (isEditMode() ? 'library.scale_type.edit' : 'library.scale_type.new') | translate }}
        </h1>
        @if (loading()) {
          <p-button [disabled]="true" [label]="'action.save' | translate" />
        } @else {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="!canSave()"
            (onClick)="save()"
          />
        }
      </div>
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="80px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      </div>
    } @else if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'library.scale_type.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
        <div class="section-card">
          <div class="section-title">{{ 'library.scale_type.name_label' | translate }}</div>
          <div class="field-group">
            <input
              pInputText
              [(ngModel)]="name"
              [placeholder]="'library.scale_type.name_label' | translate"
              style="width:100%"
            />
            @if (isTouched() && !name.trim()) {
              <span class="error-msg">{{ 'library.scale_type.name_required' | translate }}</span>
            }
          </div>
        </div>

        <div class="section-card">
          <div class="section-title">{{ 'library.scale_type.intervals_label' | translate }}</div>
          <div class="interval-chips">
            @for (label of intervalLabels; track $index) {
              @if ($index === 0) {
                <button class="interval-chip-btn root-fixed" type="button" disabled>
                  {{ label }}
                </button>
              } @else {
                <button
                  class="interval-chip-btn"
                  type="button"
                  [class.active]="selectedSemitones().has(SEMITONES[$index])"
                  (click)="toggleSemitone(SEMITONES[$index])"
                >
                  {{ label }}
                </button>
              }
            }
          </div>
          @if (isTouched() && selectedSemitones().size < 2) {
            <span class="error-msg">{{ 'library.scale_type.intervals_min' | translate }}</span>
          }

          <div style="margin-top: 16px">
            <div class="field-label" style="margin-bottom:6px">
              {{ 'library.scale_type.preview_label' | translate }}
            </div>
            <div class="preview-box">{{ notePreview() }}</div>
          </div>
        </div>
      </div>
    }
  `,
})
export class LibraryScaleTypeFormPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly service = inject(ScaleTypeService)
  private readonly t = inject(TranslateService)
  private readonly messageService = inject(MessageService)

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly isTouched = signal(false)
  readonly scaleType = signal<ScaleTypeWithCount | null>(null)
  readonly isEditMode = computed(() => this.scaleType() !== null)

  name = ''
  // selectedSemitones always includes 0 (the root)
  readonly selectedSemitones = signal<Set<number>>(new Set([0]))

  readonly SEMITONES = SEMITONES
  readonly intervalLabels = INTERVAL_LABELS

  readonly canSave = computed(
    () => this.name.trim().length > 0 && this.selectedSemitones().size >= 2,
  )

  readonly notePreview = computed(() => {
    const sorted = [...this.selectedSemitones()].sort((a, b) => a - b)
    return previewNotes(sorted)
  })

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.loading.set(true)
      try {
        const st = await this.service.getById(id)
        this.scaleType.set(st)
        this.name = st.name
        this.selectedSemitones.set(new Set(st.intervals))
      } catch {
        this.loadError.set(true)
      } finally {
        this.loading.set(false)
      }
    }
  }

  toggleSemitone(semitone: number): void {
    if (semitone === 0) return // root always active
    this.selectedSemitones.update((s) => {
      const next = new Set(s)
      next.has(semitone) ? next.delete(semitone) : next.add(semitone)
      return next
    })
  }

  navigateBack(): void {
    void this.router.navigate(['/library/scale-types'])
  }

  async save(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return
    const intervals = [...this.selectedSemitones()].sort((a, b) => a - b)
    try {
      if (this.isEditMode()) {
        await this.service.update(this.scaleType()!.id, { name: this.name.trim(), intervals })
      } else {
        await this.service.create({ name: this.name.trim(), intervals })
      }
      void this.router.navigate(['/library/scale-types'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale_type.save_error'),
      })
    }
  }
}
