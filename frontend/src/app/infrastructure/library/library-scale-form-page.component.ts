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
import { ScaleTypeService } from '../../application/scale-type.service'
import type { Scale, ScaleType, ChromaticRoot } from '../../domain/scale'
import { CHROMATIC_ROOTS } from '../../domain/scale'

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
          @if (typesLoading()) {
            <p-skeleton height="80px" styleClass="w-full" />
          } @else {
            <div class="chip-group">
              @for (st of scaleTypes(); track st.id) {
                <button
                  class="chip"
                  [class.active]="selectedTypeId() === st.id"
                  (click)="selectedTypeId.set(st.id)"
                >
                  {{ st.name }}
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
  private readonly scaleTypeService = inject(ScaleTypeService)
  private readonly t = inject(TranslateService)
  private readonly messageService = inject(MessageService)

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly typesLoading = signal(false)
  readonly scale = signal<Scale | null>(null)
  readonly scaleTypes = signal<ScaleType[]>([])
  readonly isEditMode = computed(() => this.scale() !== null)
  readonly selectedRoot = signal<ChromaticRoot>('C')
  readonly selectedTypeId = signal<string | null>(null)

  readonly derivedName = computed(() => {
    const r = this.selectedRoot()
    const tid = this.selectedTypeId()
    if (!r || !tid) return ''
    const st = this.scaleTypes().find((s) => s.id === tid)
    return st ? `${r} ${st.name}` : ''
  })

  readonly canSave = computed(() => !!this.selectedRoot() && !!this.selectedTypeId())

  readonly allRoots = CHROMATIC_ROOTS

  async ngOnInit(): Promise<void> {
    await this.loadTypes()
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.loading.set(true)
      try {
        const s = await this.service.getById(id)
        this.scale.set(s)
        this.selectedRoot.set(s.root)
        this.selectedTypeId.set(s.scaleTypeId)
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
          scaleTypeId: this.selectedTypeId()!,
        })
      } else {
        await this.service.create({
          root: this.selectedRoot(),
          scaleTypeId: this.selectedTypeId()!,
        })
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

  private async loadTypes(): Promise<void> {
    this.typesLoading.set(true)
    try {
      this.scaleTypes.set(await this.scaleTypeService.getAll())
    } catch {
      // silently ignore
    } finally {
      this.typesLoading.set(false)
    }
  }
}
