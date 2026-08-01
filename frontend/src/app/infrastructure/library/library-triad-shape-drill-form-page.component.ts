import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../shared/form-page-shell.component'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import {
  TriadShapeDrillFormComponent,
  type TriadShapeDrillFormValue,
} from './triad-shape-drill-form.component'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

@Component({
  selector: 'app-library-triad-shape-drill-form-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Card,
    Toast,
    FormPageShellComponent,
    FormPageShellContentDirective,
    TriadShapeDrillFormComponent,
  ],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleKey]="
        viewOnly() ? 'library.triad_shape_drill.view_title' : 'library.triad_shape_drill.new'
      "
      [titleText]="isEditMode() ? (drill()?.name ?? '') : null"
      [loading]="!loaded()"
      contentWidth="fluid"
      (back)="navigateBack()"
    >
      @if (!viewOnly()) {
        <p-button
          header-actions
          [label]="'action.save' | translate"
          [disabled]="!formValue()"
          (onClick)="onSave()"
        />
      }

      <ng-template formPageShellContent>
        <p-card>
          <app-triad-shape-drill-form
            [drill]="drill()"
            [readOnly]="viewOnly()"
            (formChange)="onFormChange($event)"
          />
        </p-card>
      </ng-template>
    </app-form-page-shell>
  `,
})
export class LibraryTriadShapeDrillFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly service = inject(TriadShapeDrillService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly drill = signal<TriadShapeDrill | null>(null)
  readonly isEditMode = computed(() => this.drill() !== null)
  readonly loaded = signal(false)
  readonly formValue = signal<TriadShapeDrillFormValue | null>(null)
  readonly viewOnly = signal(false)

  async ngOnInit(): Promise<void> {
    this.viewOnly.set(!!this.route.snapshot.data['viewOnly'])
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      try {
        this.drill.set(await this.service.getById(id))
      } catch {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.triad_shape_drill.load_error'),
        })
      }
    }
    this.loaded.set(true)
  }

  onFormChange(value: TriadShapeDrillFormValue | null): void {
    this.formValue.set(value)
  }

  async onSave(): Promise<void> {
    if (this.viewOnly()) return
    const value = this.formValue()
    if (!value) return
    try {
      const d = this.drill()
      if (d) {
        await this.service.update(d.id, value)
      } else {
        await this.service.create(value)
      }
      void this.router.navigate(['/library/triad-shape-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.triad_shape_drill.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/triad-shape-drills'])
  }
}
