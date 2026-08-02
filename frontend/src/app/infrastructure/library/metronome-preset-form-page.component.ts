import { Component, Injector, OnInit, computed, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { Router, ActivatedRoute } from '@angular/router'
import { FormGroup } from '@angular/forms'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { map, startWith } from 'rxjs'
import {
  FormPageShellComponent,
  FormPageShellContentDirective,
} from '../shared/form-page-shell.component'
import type { ValidationItem } from '../shared/validation-summary.component'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { MetronomePresetFormComponent } from './metronome-preset-form.component'
import {
  basicFromBeats,
  createMetronomePresetFormControls,
  extractMetronomePresetPayload,
  isRampValid,
  rampValidationErrors,
} from './metronome-preset-form.utils'
import type { MetronomePreset } from '../../domain/metronome-preset'

@Component({
  selector: 'app-metronome-preset-form-page',
  standalone: true,
  imports: [
    Toast,
    TranslatePipe,
    FormPageShellComponent,
    FormPageShellContentDirective,
    MetronomePresetFormComponent,
  ],
  providers: [MessageService],
  template: `
    <p-toast />

    <app-form-page-shell
      [titleText]="isEditMode() ? (preset()?.name ?? null) : null"
      titleKey="metronome_preset.new_title"
      [loading]="loading()"
      [loadError]="loadError()"
      loadErrorKey="metronome_preset.load_error"
      contentWidth="fluid"
      [showSaveButton]="!viewOnly()"
      [canSave]="!form.invalid && rampValid() && isTouched()"
      [saveTooltip]="pendingValidations()[0]?.key | translate"
      [validationItems]="pendingValidations()"
      (back)="navigateBack()"
      (save)="onSave()"
    >
      <ng-template formPageShellContent>
        <app-metronome-preset-form
          [form]="form"
          [readonly]="viewOnly()"
          (touched)="isTouched.set(true)"
        />
      </ng-template>
    </app-form-page-shell>
  `,
})
export class MetronomePresetFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly metronomePresetService = inject(MetronomePresetService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  private readonly injector = inject(Injector)

  readonly preset = signal<MetronomePreset | null>(null)
  readonly isEditMode = computed(() => this.preset() !== null)
  readonly viewOnly = signal(false)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  readonly form = new FormGroup({ ...createMetronomePresetFormControls() })

  private formValue!: ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>

  readonly rampValid = computed(() => {
    if (!this.formValue) return true
    return isRampValid(this.formValue())
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    if (!this.isTouched() || !this.formValue) return []
    const v = this.formValue()
    const items: ValidationItem[] = []
    if (!v.name?.trim()) {
      items.push({ key: 'validation.metronome_preset.name_required', fieldId: 'field-preset-name' })
    }
    const rampErrors = rampValidationErrors(v)
    if (rampErrors.offsetRequired) {
      items.push({
        key: 'validation.metronome_preset.ramp_offset_required',
        fieldId: 'field-ramp-offset',
      })
    }
    if (rampErrors.manualRequired) {
      items.push({
        key: 'validation.metronome_preset.ramp_manual_required',
        fieldId: 'field-ramp-start',
      })
    }
    if (rampErrors.intervalRequired) {
      items.push({
        key: 'validation.metronome_preset.ramp_interval_required',
        fieldId: 'field-ramp-interval',
      })
    }
    if (rampErrors.incrementRequired) {
      items.push({
        key: 'validation.metronome_preset.ramp_increment_required',
        fieldId: 'field-ramp-increment',
      })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    this.formValue = toSignal(
      this.form.valueChanges.pipe(
        startWith(null),
        map(() => this.form.getRawValue()),
      ),
      { injector: this.injector },
    ) as ReturnType<typeof toSignal<ReturnType<typeof this.form.getRawValue>>>

    const isViewOnly = !!this.route.snapshot.data['viewOnly']
    this.viewOnly.set(isViewOnly)

    const id = this.route.snapshot.paramMap.get('id')
    if (!id) return

    this.loading.set(true)
    try {
      const p = await this.metronomePresetService.getById(id)
      this.preset.set(p)
      const basic = p.mode === 'basic' ? basicFromBeats(p.beats) : null
      this.form.setValue({
        name: p.name,
        mode: p.mode,
        timeSignature: p.timeSignature,
        beats: p.beats,
        basicEveryPulse: basic?.everyPulse ?? true,
        basicSubdivisionCount: basic?.subdivisionCount ?? 1,
        basicSound: basic?.sound ?? 'click',
        basicAccentFirst: basic?.accentFirst ?? true,
        rampEnabled: p.rampEnabled,
        rampMode: p.rampMode ?? 'ceiling',
        rampOffsetBpm: p.rampOffsetBpm,
        startBpm: p.startBpm,
        maxBpm: p.maxBpm,
        rampTrigger: p.rampTrigger ?? 'bars',
        rampInterval: p.rampInterval,
        rampIncrementBpm: p.rampIncrementBpm,
      })
      if (isViewOnly) this.form.disable()
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (this.form.invalid || !this.rampValid()) return
    const payload = extractMetronomePresetPayload(this.form)
    try {
      const p = this.preset()
      if (p) {
        await this.metronomePresetService.update(p.id, payload)
      } else {
        await this.metronomePresetService.create(payload)
      }
      void this.router.navigate(['/library/metronome-presets'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('metronome_preset.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/metronome-presets'])
  }
}
