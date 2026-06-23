import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { FormGroup } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import { StrummingPatternFormComponent } from './strumming-pattern-form.component'
import {
  ValidationSummaryComponent,
  type ValidationItem,
} from '../shared/validation-summary.component'
import {
  createStrummingPatternFormControls,
  extractStrummingPatternPayload,
} from './strumming-pattern-form.utils'
import type { StrummingPattern } from '../../domain/strumming-pattern'

@Component({
  selector: 'app-library-strumming-pattern-form-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Toast,
    StrummingPatternFormComponent,
    ValidationSummaryComponent,
  ],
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
            {{ pattern()?.name }}
          } @else {
            {{ 'library.strumming_pattern.new' | translate }}
          }
        </h1>
        @if (!viewOnly()) {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="form.invalid || !isTouched()"
            (onClick)="onSave()"
          />
        }
      </div>
      <app-validation-summary [items]="pendingValidations()" />
    </div>

    <div class="page-content">
      <app-strumming-pattern-form
        [form]="form"
        [readonly]="viewOnly()"
        (touched)="isTouched.set(true)"
      />
    </div>
  `,
})
export class LibraryStrummingPatternFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly strummingPatternService = inject(StrummingPatternService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly pattern = signal<StrummingPattern | null>(null)
  readonly isEditMode = computed(() => this.pattern() !== null)
  readonly viewOnly = signal(false)
  readonly isTouched = signal(false)

  readonly form = new FormGroup({ ...createStrummingPatternFormControls() })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const items: ValidationItem[] = []
    if (this.form.controls.name.invalid) {
      items.push({
        key: 'validation.strumming_pattern.name_required',
        fieldId: 'field-pattern-name',
      })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    const isViewOnly = !!this.route.snapshot.data['viewOnly']
    this.viewOnly.set(isViewOnly)

    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      try {
        const p = await this.strummingPatternService.getById(id)
        this.pattern.set(p)
        this.form.setValue({
          name: p.name,
          timeSignature: p.timeSignature,
          subdivision: p.subdivision,
          bars: p.bars,
          generationMode: p.generationMode,
          pattern: p.pattern,
        })
        if (isViewOnly) this.form.disable()
      } catch {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.strumming_pattern.load_error'),
        })
      }
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (this.form.invalid) return
    const payload = extractStrummingPatternPayload(this.form)
    try {
      const p = this.pattern()
      if (p) {
        await this.strummingPatternService.update(p.id, payload)
      } else {
        await this.strummingPatternService.create(payload)
      }
      void this.router.navigate(['/library/strumming-patterns'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/strumming-patterns'])
  }
}
