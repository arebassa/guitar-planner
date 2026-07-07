import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../shared/form-page-shell.component'
import { SweepDrillService } from '../../application/sweep-drill.service'
import { SweepDrillFormComponent, type SweepDrillFormValue } from './sweep-drill-form.component'
import type { SweepDrill } from '../../domain/sweep-drill'

@Component({
  selector: 'app-library-sweep-drill-form-page',
  standalone: true,
  imports: [Toast, FormPageShellComponent, FormPageShellContentDirective, SweepDrillFormComponent],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleKey]="
        viewOnly()
          ? 'library.sweep_drill.view_title'
          : drillId()
            ? 'library.sweep_drill.edit_title'
            : 'library.sweep_drill.new_title'
      "
      [loading]="loading()"
      largeSkeletonHeight="120px"
      (back)="navigateBack()"
    >
      <ng-template formPageShellContent>
        <app-sweep-drill-form
          [initialValue]="drill()"
          [saving]="saving()"
          [readOnly]="viewOnly()"
          (formSaved)="onSaved($event)"
          (cancelled)="navigateBack()"
        />
      </ng-template>
    </app-form-page-shell>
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
  readonly viewOnly = signal(false)

  async ngOnInit(): Promise<void> {
    this.viewOnly.set(!!this.route.snapshot.data['viewOnly'])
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
    if (this.viewOnly()) return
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
