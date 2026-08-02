import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { ConfirmationService, MessageService } from 'primeng/api'
import { TableModule } from 'primeng/table'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { TipService } from '../../application/tip.service'
import type { Tip } from '../../domain/tip'

@Component({
  selector: 'app-tips-page',
  standalone: true,
  imports: [TranslatePipe, FormsModule, TableModule, Button, Toast, ConfirmDialog, ToggleSwitch],
  providers: [MessageService, ConfirmationService],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'tip.title' | translate }}</h1>
        <p-button [label]="'tip.add' | translate" severity="primary" (onClick)="createTip()" />
      </div>

      @if (loading()) {
        <p style="color:var(--text-muted)">{{ 'common.loading' | translate }}</p>
      } @else if (tips().length === 0) {
        <div class="empty-state">
          <div style="font-size:36px">💡</div>
          <p>{{ 'tip.empty' | translate }}</p>
        </div>
      } @else {
        <p-table [value]="tips()" [tableStyle]="{ 'min-width': '40rem' }" stripedRows>
          <ng-template #header>
            <tr>
              <th>{{ 'tip.content' | translate }}</th>
              <th style="width:7rem">{{ 'tip.shown' | translate }}</th>
              <th style="width:6rem">{{ 'tip.active_label' | translate }}</th>
              <th style="width:14rem"></th>
            </tr>
          </ng-template>
          <ng-template #body let-tip>
            <tr>
              <td>
                <span class="rich-text" [innerHTML]="tip.content"></span>
              </td>
              <td style="color:var(--text-muted)">{{ tip.timesShown }}</td>
              <td>
                <p-toggleswitch
                  [ngModel]="tip.active"
                  (onChange)="toggleActive(tip)"
                  [inputId]="'active_' + tip.id"
                />
              </td>
              <td>
                <div style="display:flex;gap:2px;justify-content:flex-end">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewTip(tip)"
                  />
                  <p-button
                    [text]="true"
                    icon="pi pi-pencil"
                    [ariaLabel]="'tip.edit' | translate"
                    (onClick)="editTip(tip)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateTip(tip)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'tip.delete' | translate"
                    (onClick)="confirmDelete(tip)"
                  />
                </div>
              </td>
            </tr>
          </ng-template>
        </p-table>
      }
    </div>
  `,
})
export class TipsPageComponent implements OnInit {
  private readonly svc = inject(TipService)
  private readonly router = inject(Router)
  private readonly messageService = inject(MessageService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly t = inject(TranslateService)

  protected readonly tips = signal<Tip[]>([])
  protected readonly loading = signal(true)

  async ngOnInit(): Promise<void> {
    await this.reload()
  }

  createTip(): void {
    void this.router.navigate(['/tips', 'new'])
  }

  viewTip(tip: Tip): void {
    void this.router.navigate(['/tips', tip.id])
  }

  editTip(tip: Tip): void {
    void this.router.navigate(['/tips', tip.id, 'edit'])
  }

  async duplicateTip(tip: Tip): Promise<void> {
    try {
      const copy = await this.svc.create({
        content: tip.content,
        categoryId: tip.categoryId,
        weight: tip.weight,
      })
      await this.reload()
      void this.router.navigate(['/tips', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('tip.duplicate_error'),
      })
    }
  }

  async toggleActive(tip: Tip): Promise<void> {
    await this.svc.update(tip.id, { active: !tip.active })
    await this.reload()
  }

  confirmDelete(tip: Tip): void {
    this.confirmationService.confirm({
      message: this.t.instant('tip.delete_confirm'),
      accept: async () => {
        try {
          await this.svc.delete(tip.id)
          await this.reload()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('tip.delete_error'),
          })
        }
      },
    })
  }

  private async reload(): Promise<void> {
    this.loading.set(true)
    try {
      this.tips.set(await this.svc.getAll())
    } finally {
      this.loading.set(false)
    }
  }
}
