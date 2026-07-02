import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { SweepDrillService } from '../../application/sweep-drill.service'
import { SweepDrillFormComponent, type SweepDrillFormValue } from './sweep-drill-form.component'
import type { SweepDrill } from '../../domain/sweep-drill'

@Component({
  selector: 'app-library-sweep-drill-form-page',
  standalone: true,
  imports: [TranslatePipe, Button, Skeleton, Toast, SweepDrillFormComponent],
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
        padding: 24px 0 48px;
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
          @if (drillId()) {
            {{ 'library.sweep_drill.edit_title' | translate }}
          } @else {
            {{ 'library.sweep_drill.new_title' | translate }}
          }
        </h1>
      </div>
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="56px" styleClass="mb-4" />
        <p-skeleton height="120px" styleClass="mb-4" />
        <p-skeleton height="120px" />
      </div>
    } @else {
      <div class="page-content">
        <app-sweep-drill-form
          [initialValue]="drill()"
          [saving]="saving()"
          (formSaved)="onSaved($event)"
          (cancelled)="navigateBack()"
        />
      </div>
    }
  `,
})
export class LibrarySweepDrillFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly sweepDrillService = inject(SweepDrillService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly drillId = signal<string | null>(null)
  readonly drill = signal<SweepDrill | null>(null)
  readonly saving = signal(false)
  readonly loading = signal(false)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (!id) return
    this.loading.set(true)
    try {
      const result = await this.sweepDrillService.getById(id)
      this.drill.set(result)
      this.drillId.set(id)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.sweep_drill.load_error'),
      })
      this.navigateBack()
    } finally {
      this.loading.set(false)
    }
  }

  async onSaved(value: SweepDrillFormValue): Promise<void> {
    this.saving.set(true)
    try {
      const id = this.drillId()
      if (id) {
        await this.sweepDrillService.update(id, value)
      } else {
        await this.sweepDrillService.create(value)
      }
      void this.router.navigate(['/library/sweep-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.sweep_drill.save_error'),
      })
      this.saving.set(false)
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/sweep-drills'])
  }
}
