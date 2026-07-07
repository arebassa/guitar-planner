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
  DegreesDrillFormComponent,
  type DegreesDrillFormValue,
} from './degrees-drill-form.component'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import type { DegreesDrill } from '../../domain/degrees-drill'

@Component({
  selector: 'app-library-degrees-drill-form-page',
  standalone: true,
  imports: [
    Toast,
    FormPageShellComponent,
    FormPageShellContentDirective,
    DegreesDrillFormComponent,
  ],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleKey]="
        viewOnly()
          ? 'library.degrees_drill.view_title'
          : drillId()
            ? 'library.degrees_drill.edit_title'
            : 'library.degrees_drill.new_title'
      "
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="library.degrees_drill.load_error"
      largeSkeletonHeight="160px"
      (back)="navigateBack()"
    >
      <ng-template formPageShellContent>
        <app-degrees-drill-form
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
export class LibraryDegreesDrillFormPageComponent implements OnInit {
  readonly drillId = signal<string | null>(null)
  readonly drill = signal<DegreesDrill | null>(null)
  readonly saving = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly viewOnly = signal(false)

  private readonly degreesDrillService = inject(DegreesDrillService)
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
      this.drill.set(await this.degreesDrillService.getById(id))
      this.drillId.set(id)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  async onSaved(value: DegreesDrillFormValue): Promise<void> {
    if (this.viewOnly()) return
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
