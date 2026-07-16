import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../shared/form-page-shell.component'
import {
  SpiderwalkDrillFormComponent,
  type SpiderwalkDrillFormValue,
} from './spiderwalk-drill-form.component'
import { SpiderwalkDrillService } from '../../application/spiderwalk-drill.service'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'

@Component({
  selector: 'app-library-spiderwalk-drill-form-page',
  standalone: true,
  imports: [
    Toast,
    FormPageShellComponent,
    FormPageShellContentDirective,
    SpiderwalkDrillFormComponent,
  ],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleKey]="
        viewOnly()
          ? 'library.spiderwalk_drill.view_title'
          : drillId()
            ? 'library.spiderwalk_drill.edit_title'
            : 'library.spiderwalk_drill.new_title'
      "
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="library.spiderwalk_drill.load_error"
      contentWidth="default"
      largeSkeletonHeight="320px"
      (back)="navigateBack()"
    >
      <ng-template formPageShellContent>
        <app-spiderwalk-drill-form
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
export class LibrarySpiderwalkDrillFormPageComponent implements OnInit {
  readonly drillId = signal<string | null>(null)
  readonly drill = signal<SpiderwalkDrill | null>(null)
  readonly saving = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly viewOnly = signal(false)

  private readonly spiderwalkDrillService = inject(SpiderwalkDrillService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  async ngOnInit(): Promise<void> {
    this.viewOnly.set(!!this.route.snapshot.data['viewOnly'])
    const id = this.route.snapshot.paramMap.get('id')
    if (!id) return
    this.loading.set(true)
    try {
      this.drill.set(await this.spiderwalkDrillService.getById(id))
      this.drillId.set(id)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  async onSaved(value: SpiderwalkDrillFormValue): Promise<void> {
    if (this.viewOnly()) return
    this.saving.set(true)
    try {
      const id = this.drillId()
      if (id) await this.spiderwalkDrillService.update(id, value)
      else await this.spiderwalkDrillService.create(value)
      this.router.navigate(['/library/spiderwalk-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('library.spiderwalk_drill.save_error'),
      })
      this.saving.set(false)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/library/spiderwalk-drills'])
  }
}
