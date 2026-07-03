import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import {
  DegreesDrillFormComponent,
  type DegreesDrillFormValue,
} from './degrees-drill-form.component'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import type { DegreesDrill } from '../../domain/degrees-drill'

@Component({
  selector: 'app-library-degrees-drill-form-page',
  standalone: true,
  imports: [TranslatePipe, Button, Skeleton, Message, Toast, DegreesDrillFormComponent],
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
      .page-title {
        margin: 0;
        font-size: var(--text-lg);
        font-weight: 700;
        flex: 1;
      }
      .page-content {
        max-width: 640px;
        margin: 0 auto;
        padding: 0 0 48px;
      }
      .mb-4 {
        margin-bottom: 16px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 0 0 32px;
        }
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
        <h1 class="page-title">
          {{
            (drillId() ? 'library.degrees_drill.edit_title' : 'library.degrees_drill.new_title')
              | translate
          }}
        </h1>
      </div>
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="56px" styleClass="mb-4" />
        <p-skeleton height="160px" styleClass="mb-4" />
        <p-skeleton height="120px" />
      </div>
    } @else if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'library.degrees_drill.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
        <app-degrees-drill-form
          [initialValue]="drill()"
          [saving]="saving()"
          (formSaved)="onSaved($event)"
          (cancelled)="navigateBack()"
        />
      </div>
    }
  `,
})
export class LibraryDegreesDrillFormPageComponent implements OnInit {
  readonly drillId = signal<string | null>(null)
  readonly drill = signal<DegreesDrill | null>(null)
  readonly saving = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  private readonly degreesDrillService = inject(DegreesDrillService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (!id) return
    this.loading.set(true)
    try {
      this.drill.set(await this.degreesDrillService.getById(id))
      this.drillId.set(id)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  async onSaved(value: DegreesDrillFormValue): Promise<void> {
    this.saving.set(true)
    try {
      const id = this.drillId()
      if (id) await this.degreesDrillService.update(id, value)
      else await this.degreesDrillService.create(value)
      this.router.navigate(['/library/degrees-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('library.degrees_drill.save_error'),
      })
      this.saving.set(false)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/library/degrees-drills'])
  }
}
