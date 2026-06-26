import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { MessageService } from 'primeng/api'
import { ScaleService } from '../../application/scale.service'
import type { Scale, ScaleType, ChromaticRoot } from '../../domain/scale'
import {
  CHROMATIC_ROOTS,
  SCALE_TYPE_FAMILIES,
  SCALE_TYPE_LABELS,
  deriveScaleName,
} from '../../domain/scale'

@Component({
  selector: 'app-library-scale-form-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Message, Toast, Skeleton],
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
      .chip-group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .chip {
        padding: 4px 14px;
        border-radius: 999px;
        font-size: 0.85rem;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color-secondary);
        transition: all 0.15s;
        font-weight: 500;
      }
      .chip.active {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
      }
      .family-label {
        font-size: 0.75rem;
        color: var(--text-muted);
        margin: 8px 0 4px 0;
      }
      .derived-name {
        margin-top: 16px;
        padding: 12px 16px;
        border-radius: 8px;
        background: var(--surface-ground);
        font-size: 1.2rem;
        font-weight: 700;
        color: var(--primary-color);
        text-align: center;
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
        <h1>{{ (isEditMode() ? 'library.scale.edit' : 'library.scale.new') | translate }}</h1>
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
        <p-skeleton height="180px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      </div>
    } @else if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'library.scale.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
        <div class="section-card">
          <div class="section-title">{{ 'library.scale.root_label' | translate }}</div>
          <div class="chip-group">
            @for (root of allRoots; track root) {
              <button
                class="chip"
                [class.active]="selectedRoot() === root"
                (click)="selectedRoot.set(root)"
              >
                {{ root }}
              </button>
            }
          </div>
        </div>

        <div class="section-card">
          <div class="section-title">{{ 'library.scale.type_label' | translate }}</div>
          @for (family of families; track family.label) {
            <div class="family-label">{{ family.label }}</div>
            <div class="chip-group" style="margin-bottom:4px">
              @for (t of family.types; track t) {
                <button
                  class="chip"
                  [class.active]="selectedType() === t"
                  (click)="selectedType.set(t)"
                >
                  {{ typeLabel(t) }}
                </button>
              }
            </div>
          }
        </div>

        @if (derivedName()) {
          <div class="derived-name">{{ derivedName() }}</div>
        }
      </div>
    }
  `,
})
export class LibraryScaleFormPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly service = inject(ScaleService)
  private readonly t = inject(TranslateService)
  private readonly messageService = inject(MessageService)

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly scale = signal<Scale | null>(null)
  readonly isEditMode = computed(() => this.scale() !== null)
  readonly selectedRoot = signal<ChromaticRoot>('C')
  readonly selectedType = signal<ScaleType>('major')
  readonly derivedName = computed(() => {
    const r = this.selectedRoot()
    const t = this.selectedType()
    return r && t ? deriveScaleName(r, t) : ''
  })
  readonly canSave = computed(() => !!this.selectedRoot() && !!this.selectedType())

  readonly allRoots = CHROMATIC_ROOTS
  readonly families = SCALE_TYPE_FAMILIES

  typeLabel(t: ScaleType): string {
    return SCALE_TYPE_LABELS[t]
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.loading.set(true)
      try {
        const s = await this.service.getById(id)
        this.scale.set(s)
        this.selectedRoot.set(s.root)
        this.selectedType.set(s.scaleType)
      } catch {
        this.loadError.set(true)
      } finally {
        this.loading.set(false)
      }
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/scales'])
  }

  async save(): Promise<void> {
    if (!this.canSave()) return
    try {
      if (this.isEditMode()) {
        await this.service.update(this.scale()!.id, {
          root: this.selectedRoot(),
          scaleType: this.selectedType(),
        })
      } else {
        await this.service.create({ root: this.selectedRoot(), scaleType: this.selectedType() })
      }
      void this.router.navigate(['/library/scales'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale.save_error'),
      })
    }
  }
}
