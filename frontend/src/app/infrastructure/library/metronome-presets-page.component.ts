import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { ConfirmationService, MessageService } from 'primeng/api'
import { IndexShellComponent } from '../shared/index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { GridCardComponent } from '../shared/grid-card.component'
import { RowCardComponent } from '../shared/row-card.component'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'
import type { CardAction, MetaChip } from '../shared/card.model'
import { MetronomePresetService } from '../../application/metronome-preset.service'
import type { MetronomePreset, MetronomePresetMode } from '../../domain/metronome-preset'
import { TIME_SIGNATURE_OPTIONS } from './metronome-preset-form.utils'

const MODE_OPTIONS: { value: MetronomePresetMode; label: string }[] = [
  { value: 'basic', label: 'Básico' },
  { value: 'advanced', label: 'Avanzado' },
]

@Component({
  selector: 'app-metronome-presets-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Toast,
    ConfirmDialog,
    ToggleSwitch,
    IndexShellComponent,
    FilterSectionComponent,
    GridCardComponent,
    RowCardComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .filter-panel {
        width: 240px;
        flex-shrink: 0;
        padding: 24px 20px;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
        height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
      }
      .filter-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .filter-chip {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: var(--text-sm);
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .filter-chip:hover:not(.filter-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .filter-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .filter-divider {
        border-top: 1px solid var(--surface-border);
        margin: 16px 0;
      }
      .filter-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        user-select: none;
      }
      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 24px;
      }
      .card-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .preset-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          border-bottom: 1px solid var(--surface-border);
          height: auto;
        }
        .main-area {
          padding: 16px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-index-shell
      titleKey="metronome_preset.title"
      subtitleKey="metronome_preset.subtitle"
      searchPlaceholderKey="metronome_preset.search_placeholder"
      emptyKey="metronome_preset.empty"
      emptyFilteredKey="metronome_preset.empty_filtered"
      clearFiltersKey="metronome_preset.filter.clear"
      newLabelKey="metronome_preset.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredPresets().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      skeletonHeight="48px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/metronome-presets/new'])"
    >
      <div filters>
        <app-filter-section
          storageNamespace="metronome.presets"
          sectionKey="time-signature"
          labelKey="metronome_preset.filter.time_signature"
          [summary]="selectedTimeSignatures().size || null"
        >
          <div class="filter-chips">
            @for (ts of timeSignatures; track ts) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedTimeSignatures().has(ts)"
                (click)="onTimeSignatureToggle(ts)"
              >
                {{ ts }}
              </button>
            }
          </div>
        </app-filter-section>

        <app-filter-section
          storageNamespace="metronome.presets"
          sectionKey="mode"
          labelKey="metronome_preset.filter.mode"
          [summary]="selectedModes().size || null"
        >
          <div class="filter-chips">
            @for (m of modes; track m.value) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedModes().has(m.value)"
                (click)="onModeToggle(m.value)"
              >
                {{ m.label }}
              </button>
            }
          </div>
        </app-filter-section>

        <div class="filter-divider"></div>

        <div class="filter-check-row" (click)="onRampToggleRowClick($event)">
          <p-toggleswitch [ngModel]="rampOnly()" (ngModelChange)="rampOnly.set($event)" />
          <span>{{ 'metronome_preset.filter.ramp_only' | translate }}</span>
        </div>
      </div>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="card-list">
            @for (preset of filteredPresets(); track preset.id) {
              <app-row-card
                [title]="preset.name"
                [metaChips]="presetMetaChips(preset)"
                [actions]="presetActions(preset)"
                (rowClick)="router.navigate(['/library/metronome-presets', preset.id])"
              />
            }
          </div>
        } @else {
          <div class="preset-grid">
            @for (preset of filteredPresets(); track preset.id) {
              <app-grid-card
                [title]="preset.name"
                [metaChips]="presetMetaChips(preset)"
                [actions]="presetActions(preset)"
                (cardClick)="router.navigate(['/library/metronome-presets', preset.id])"
              />
            }
          </div>
        }
      </ng-container>
    </app-index-shell>
  `,
})
export class MetronomePresetsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly metronomePresetService = inject(MetronomePresetService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly allPresets = signal<MetronomePreset[]>([])
  readonly loading = signal(true)
  readonly searchQuery = signal('')
  readonly selectedTimeSignatures = signal<Set<string>>(new Set())
  readonly selectedModes = signal<Set<MetronomePresetMode>>(new Set())
  readonly rampOnly = signal(false)

  readonly timeSignatures = TIME_SIGNATURE_OPTIONS.map((o) => o.value)
  readonly modes = MODE_OPTIONS

  readonly filteredPresets = computed<MetronomePreset[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const ts = this.selectedTimeSignatures()
    const modes = this.selectedModes()
    const rampOnly = this.rampOnly()

    return this.allPresets().filter((p) => {
      if (q && !p.name.toLowerCase().includes(q)) return false
      if (ts.size > 0 && !ts.has(p.timeSignature)) return false
      if (modes.size > 0 && !modes.has(p.mode)) return false
      if (rampOnly && !p.rampEnabled) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () =>
      this.selectedTimeSignatures().size > 0 || this.selectedModes().size > 0 || this.rampOnly(),
  )

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onTimeSignatureToggle(ts: string): void {
    const next = new Set(this.selectedTimeSignatures())
    if (next.has(ts)) next.delete(ts)
    else next.add(ts)
    this.selectedTimeSignatures.set(next)
  }

  onModeToggle(mode: MetronomePresetMode): void {
    const next = new Set(this.selectedModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedModes.set(next)
  }

  onRampToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.rampOnly.update((v) => !v)
  }

  clearFilters(): void {
    this.selectedTimeSignatures.set(new Set())
    this.selectedModes.set(new Set())
    this.rampOnly.set(false)
    this.searchQuery.set('')
  }

  async onDuplicate(preset: MetronomePreset): Promise<void> {
    try {
      const copy = await this.metronomePresetService.create({
        name: `${this.t.instant('metronome_preset.duplicate_prefix')} ${preset.name}`,
        mode: preset.mode,
        timeSignature: preset.timeSignature,
        beats: preset.beats,
        rampEnabled: preset.rampEnabled,
        rampMode: preset.rampMode,
        rampOffsetBpm: preset.rampOffsetBpm,
        startBpm: preset.startBpm,
        maxBpm: preset.maxBpm,
        rampTrigger: preset.rampTrigger,
        rampInterval: preset.rampInterval,
        rampIncrementBpm: preset.rampIncrementBpm,
      })
      await this.load()
      void this.router.navigate(['/library/metronome-presets', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('metronome_preset.duplicate_error'),
      })
    }
  }

  confirmDelete(preset: MetronomePreset): void {
    this.confirmationService.confirm({
      message: this.t.instant('metronome_preset.delete_confirm', { name: preset.name }),
      accept: async () => {
        try {
          await this.metronomePresetService.delete(preset.id)
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('metronome_preset.delete_error'),
          })
        }
      },
    })
  }

  presetMetaChips(preset: MetronomePreset): MetaChip[] {
    const chips: MetaChip[] = [
      { label: preset.timeSignature, severity: 'secondary' },
      { label: this.t.instant('metronome_preset.mode.' + preset.mode) },
    ]
    if (preset.rampEnabled) {
      chips.push({ label: this.t.instant('metronome_preset.filter.ramp_only') })
    }
    return chips
  }

  presetActions(preset: MetronomePreset): CardAction[] {
    return [
      {
        icon: 'pi pi-eye',
        ariaLabel: this.t.instant('action.view'),
        onClick: () => void this.router.navigate(['/library/metronome-presets', preset.id]),
      },
      {
        icon: 'pi pi-pencil',
        ariaLabel: this.t.instant('action.edit'),
        onClick: () => void this.router.navigate(['/library/metronome-presets', preset.id, 'edit']),
      },
      {
        icon: 'pi pi-copy',
        ariaLabel: this.t.instant('action.duplicate'),
        onClick: () => void this.onDuplicate(preset),
      },
      {
        icon: 'pi pi-trash',
        ariaLabel: this.t.instant('action.delete'),
        severity: 'danger',
        onClick: () => this.confirmDelete(preset),
      },
    ]
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.allPresets.set(await this.metronomePresetService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('metronome_preset.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
