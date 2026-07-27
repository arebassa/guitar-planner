import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Select } from 'primeng/select'
import { Slider } from 'primeng/slider'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { UserSettingsService } from '../../application/user-settings.service'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'
import type { MetronomePreset } from '../../domain/metronome-preset'

interface MetronomeSettingsDraft {
  defaultMetronomePresetId: string | null
  metronomeVolume: number
  metronomeMuted: boolean
}

const DEFAULT_DRAFT: MetronomeSettingsDraft = {
  defaultMetronomePresetId: null,
  metronomeVolume: 70,
  metronomeMuted: false,
}

@Component({
  selector: 'app-metronome-settings-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Select, Slider, ToggleSwitch, Toast],
  providers: [MessageService],
  styles: [
    `
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }

      .page-title {
        font-size: var(--text-xl);
        font-weight: 700;
      }

      .page-subtitle {
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
        margin-top: 4px;
      }

      .card {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 24px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .section-intro h2 {
        font-size: var(--text-lg);
        font-weight: 600;
        margin-bottom: 4px;
      }

      .section-intro p {
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }

      .field-divider {
        border-top: 1px solid var(--surface-border);
        margin: 4px 0;
      }

      .field-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
      }

      .form-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 8px;
      }

      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }

        .form-actions {
          justify-content: stretch;
        }

        .form-actions p-button {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <p-toast position="top-right" />

    <div class="page-content">
      <div class="section-header">
        <h1 class="page-title">{{ 'metronome_settings.title' | translate }}</h1>
        <p class="page-subtitle">{{ 'metronome_settings.subtitle' | translate }}</p>
      </div>

      @if (loading()) {
        <p>{{ 'common.loading' | translate }}</p>
      } @else {
        <div class="card">
          <div class="section-intro">
            <h2>{{ 'metronome_settings.default_preset.title' | translate }}</h2>
            <p>{{ 'metronome_settings.default_preset.subtitle' | translate }}</p>
          </div>

          <div class="field">
            <label for="field-default-preset">{{
              'metronome_settings.default_preset.label' | translate
            }}</label>
            <p-select
              id="field-default-preset"
              [options]="presetOptions()"
              [ngModel]="draft().defaultMetronomePresetId"
              (ngModelChange)="onDraftChange({ defaultMetronomePresetId: $event })"
              [placeholder]="'metronome_settings.default_preset.placeholder' | translate"
              styleClass="w-full"
            />
          </div>

          <div class="field-divider"></div>

          <div class="section-intro">
            <h2>{{ 'metronome_settings.volume.title' | translate }}</h2>
          </div>

          <div class="field-check-row" (click)="onMutedToggleRowClick($event)">
            <p-toggleswitch
              [ngModel]="draft().metronomeMuted"
              (ngModelChange)="onMutedChange($event)"
            />
            <span>{{ 'metronome_settings.volume.muted' | translate }}</span>
          </div>

          <div class="field">
            <label>{{
              'metronome_settings.volume.label' | translate: { value: draft().metronomeVolume }
            }}</label>
            <p-slider
              [ngModel]="draft().metronomeVolume"
              (ngModelChange)="onDraftChange({ metronomeVolume: $event })"
              [min]="0"
              [max]="100"
              [disabled]="draft().metronomeMuted"
            />
          </div>

          <div class="form-actions">
            <p-button
              [label]="'action.save' | translate"
              [loading]="saving()"
              [disabled]="!dirty()"
              (onClick)="save()"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class MetronomeSettingsPageComponent implements OnInit {
  private readonly userSettingsService = inject(UserSettingsService)
  private readonly metronomePresetService = inject(MetronomePresetService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly loading = signal(true)
  readonly saving = signal(false)
  readonly presets = signal<MetronomePreset[]>([])
  readonly draft = signal<MetronomeSettingsDraft>({ ...DEFAULT_DRAFT })
  readonly original = signal<MetronomeSettingsDraft>({ ...DEFAULT_DRAFT })

  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.original()))
  readonly presetOptions = computed(() =>
    this.presets().map((p) => ({ label: p.name, value: p.id })),
  )

  async ngOnInit(): Promise<void> {
    try {
      const [settings, presets] = await Promise.all([
        this.userSettingsService.get(),
        this.metronomePresetService.getAll(),
      ])
      this.presets.set(presets)
      const resolved: MetronomeSettingsDraft = {
        defaultMetronomePresetId: settings.defaultMetronomePresetId ?? null,
        metronomeVolume: settings.metronomeVolume ?? DEFAULT_DRAFT.metronomeVolume,
        metronomeMuted: settings.metronomeMuted ?? DEFAULT_DRAFT.metronomeMuted,
      }
      this.draft.set(resolved)
      this.original.set(resolved)
    } finally {
      this.loading.set(false)
    }
  }

  onDraftChange(patch: Partial<MetronomeSettingsDraft>): void {
    this.draft.update((d) => ({ ...d, ...patch }))
  }

  onMutedChange(value: boolean): void {
    this.onDraftChange({ metronomeMuted: value })
  }

  onMutedToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.onMutedChange(!this.draft().metronomeMuted)
  }

  async save(): Promise<void> {
    this.saving.set(true)
    try {
      const settings = await this.userSettingsService.updateMetronomeSettings(this.draft())
      const resolved: MetronomeSettingsDraft = {
        defaultMetronomePresetId: settings.defaultMetronomePresetId ?? null,
        metronomeVolume: settings.metronomeVolume ?? DEFAULT_DRAFT.metronomeVolume,
        metronomeMuted: settings.metronomeMuted ?? DEFAULT_DRAFT.metronomeMuted,
      }
      this.draft.set(resolved)
      this.original.set(resolved)
      this.messageService.add({
        severity: 'success',
        summary: this.t.instant('metronome_settings.saved'),
        life: 3000,
      })
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        life: 4000,
      })
    } finally {
      this.saving.set(false)
    }
  }
}
