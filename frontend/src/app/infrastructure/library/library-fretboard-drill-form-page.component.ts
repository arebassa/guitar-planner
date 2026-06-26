import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import {
  FretboardDrillFormComponent,
  type FretboardDrillFormValue,
} from './fretboard-drill-form.component'
import type { FretboardDrill } from '../../domain/fretboard-drill'

@Component({
  selector: 'app-library-fretboard-drill-form-page',
  standalone: true,
  imports: [TranslatePipe, Button, Card, Toast, FretboardDrillFormComponent],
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
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
        flex: 1;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button [text]="true" icon="pi pi-arrow-left" (onClick)="navigateBack()" />
        <h1>
          @if (isEditMode()) {
            {{ drill()?.name }}
          } @else {
            {{ 'library.fretboard_drill.new' | translate }}
          }
        </h1>
        <p-button
          [label]="'action.save' | translate"
          [disabled]="!formValue()"
          (onClick)="onSave()"
        />
      </div>
    </div>

    <div class="page-content">
      <p-card>
        @if (loaded()) {
          <app-fretboard-drill-form [drill]="drill()" (formChange)="onFormChange($event)" />
        }
      </p-card>
    </div>
  `,
})
export class LibraryFretboardDrillFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly service = inject(FretboardDrillService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly drill = signal<FretboardDrill | null>(null)
  readonly isEditMode = computed(() => this.drill() !== null)
  readonly loaded = signal(false)
  readonly formValue = signal<FretboardDrillFormValue | null>(null)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      try {
        this.drill.set(await this.service.getById(id))
      } catch {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.fretboard_drill.load_error'),
        })
      }
    }
    this.loaded.set(true)
  }

  onFormChange(value: FretboardDrillFormValue | null): void {
    this.formValue.set(value)
  }

  async onSave(): Promise<void> {
    const value = this.formValue()
    if (!value) return
    try {
      const d = this.drill()
      if (d) {
        await this.service.update(d.id, value)
      } else {
        await this.service.create(value)
      }
      void this.router.navigate(['/library/fretboard-drills'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.fretboard_drill.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/fretboard-drills'])
  }
}
