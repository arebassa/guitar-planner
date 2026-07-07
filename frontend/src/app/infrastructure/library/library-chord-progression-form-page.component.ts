import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router, ActivatedRoute } from '@angular/router'
import { FormGroup } from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { ChordProgressionService } from '../../application/chord-progression.service'
import { ChordProgressionFormComponent } from './chord-progression-form.component'
import {
  ValidationSummaryComponent,
  type ValidationItem,
} from '../shared/validation-summary.component'
import {
  createChordProgressionFormControls,
  extractChordProgressionPayload,
} from './chord-progression-form.utils'
import type { ChordProgression } from '../../domain/chord-progression'

@Component({
  selector: 'app-library-chord-progression-form-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Card,
    Toast,
    ChordProgressionFormComponent,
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
            {{ progression()?.name }}
          } @else if (viewOnly()) {
            {{ 'library.chord_progression.view_title' | translate }}
          } @else {
            {{ 'library.chord_progression.new' | translate }}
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
      <p-card>
        @if (loaded()) {
          <app-chord-progression-form [form]="form" (touched)="isTouched.set(true)" />
        }
      </p-card>
    </div>
  `,
})
export class LibraryChordProgressionFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly chordProgressionService = inject(ChordProgressionService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly progression = signal<ChordProgression | null>(null)
  readonly isEditMode = computed(() => this.progression() !== null)
  readonly isTouched = signal(false)
  readonly loaded = signal(false)
  readonly viewOnly = signal(false)

  readonly form = new FormGroup({ ...createChordProgressionFormControls() })
  private readonly formStatus = toSignal(this.form.statusChanges, {
    initialValue: this.form.status,
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched()) return []
    const _status = this.formStatus()
    const items: ValidationItem[] = []
    if (this.form.controls.name.invalid) {
      items.push({
        key: 'validation.chord_progression.name_required',
        fieldId: 'field-progression-name',
      })
    }
    if (this.form.controls.chords.invalid) {
      items.push({
        key: 'validation.chord_progression.chords_required',
        fieldId: 'field-progression-chords',
      })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    this.viewOnly.set(!!this.route.snapshot.data['viewOnly'])
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      try {
        const p = await this.chordProgressionService.getById(id)
        this.progression.set(p)
        this.form.setValue({
          name: p.name,
          chords: p.chords,
          key: p.key,
        })
        if (this.viewOnly()) this.form.disable({ emitEvent: false })
      } catch {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.chord_progression.load_error'),
        })
      }
    }
    this.loaded.set(true)
  }

  async onSave(): Promise<void> {
    if (this.viewOnly()) return
    this.isTouched.set(true)
    if (this.form.invalid) return
    const payload = extractChordProgressionPayload(this.form)
    try {
      const p = this.progression()
      if (p) {
        await this.chordProgressionService.update(p.id, payload)
      } else {
        await this.chordProgressionService.create(payload)
      }
      void this.router.navigate(['/library/chord-progressions'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord_progression.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/chord-progressions'])
  }
}
