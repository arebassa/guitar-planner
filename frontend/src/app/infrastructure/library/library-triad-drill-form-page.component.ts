import { Component, OnInit, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../shared/form-page-shell.component'
import { TriadDrillFormComponent, type TriadDrillFormValue } from './triad-drill-form.component'
import { TriadDrillService } from '../../application/triad-drill.service'
import type { TriadDrill } from '../../domain/triad-drill'

@Component({
  selector: 'app-library-triad-drill-form-page',
  standalone: true,
  imports: [Toast, FormPageShellComponent, FormPageShellContentDirective, TriadDrillFormComponent],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleKey]="
        viewOnly()
          ? 'library.triad_drill.view_title'
          : drillId()
            ? 'library.triad_drill.edit_title'
            : 'library.triad_drill.new_title'
      "
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="library.triad_drill.load_error"
      largeSkeletonHeight="160px"
      (back)="navigateBack()"
    >
      <ng-template formPageShellContent>
        <app-triad-drill-form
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
export class LibraryTriadDrillFormPageComponent implements OnInit {
  readonly drillId = signal<string | null>(null)
  readonly drill = signal<TriadDrill | null>(null)
  readonly saving = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly viewOnly = signal(false)

  private readonly triadDrillService = inject(TriadDrillService)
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
      this.drill.set(await this.triadDrillService.getById(id))
      this.drillId.set(id)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  async onSaved(value: TriadDrillFormValue): Promise<void> {
    if (this.viewOnly()) return
    this.saving.set(true)
    try {
      const id = this.drillId()
      if (id) await this.triadDrillService.update(id, value)
      else await this.triadDrillService.create(value)
      this.router.navigate(['/library/triad-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('library.triad_drill.save_error'),
      })
      this.saving.set(false)
    }
  }

  navigateBack(): void {
    this.router.navigate(['/library/triad-drills'])
  }
}
