import {
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Popover } from 'primeng/popover'
import { Slider, type SliderSlideEndEvent } from 'primeng/slider'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Tooltip } from 'primeng/tooltip'
import { MetronomeClickEngine } from './metronome-click-engine.service'
import { UserSettingsService } from '../../application/user-settings.service'
import { isToggleSwitchTarget } from './toggle-switch.util'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PULSE_DURATION_MS = 100

@Component({
  selector: 'app-metronome-widget',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Popover, Slider, ToggleSwitch, Tooltip],
  styles: [
    `
      .metronome-widget {
        flex-shrink: 0;
        width: 160px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }

      .metronome-widget__ring {
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .metronome-widget__ring i {
        font-size: 48px;
        color: var(--surface-border);
        transition: color 0.1s ease;
      }

      .metronome-widget__ring--pulsing i {
        color: var(--primary-color);
      }

      .metronome-widget__ring--paused {
        opacity: 0.5;
      }

      .metronome-widget__name {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 100%;
      }

      .metronome-widget__volume-panel {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 12px;
        min-width: 180px;
      }

      .metronome-widget__mute-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        cursor: pointer;
      }

      .metronome-widget--compact {
        width: auto;
        flex-direction: row;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      }

      .metronome-widget--compact .metronome-widget__ring {
        width: 24px;
        height: 24px;
      }

      .metronome-widget--compact .metronome-widget__ring i {
        font-size: 24px;
      }

      @media (max-width: 767px) {
        .metronome-widget:not(.metronome-widget--compact) {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <div class="metronome-widget" [class.metronome-widget--compact]="compact">
      <div
        class="metronome-widget__ring"
        [class.metronome-widget__ring--pulsing]="pulsing()"
        [class.metronome-widget__ring--idle]="!started"
        [class.metronome-widget__ring--paused]="paused"
      >
        <i class="pi pi-circle-fill"></i>
      </div>

      @if (!compact) {
        <span class="metronome-widget__name">{{ preset.name }}</span>
      }

      <p-button
        [text]="true"
        [rounded]="true"
        severity="secondary"
        [size]="compact ? 'small' : undefined"
        [icon]="volumeIcon()"
        [ariaLabel]="'execution.metronome.volume' | translate"
        [pTooltip]="!compact ? ('execution.metronome.volume' | translate) : undefined"
        tooltipPosition="bottom"
        (onClick)="volumePanel.toggle($event)"
      />

      <p-popover #volumePanel>
        <div class="metronome-widget__volume-panel">
          <div class="metronome-widget__mute-row" (click)="onMuteRowClick($event)">
            <span>{{ 'execution.metronome.mute' | translate }}</span>
            <p-toggleswitch [ngModel]="muted()" (ngModelChange)="onMutedChange($event)" />
          </div>
          <p-slider
            [ngModel]="volume()"
            (ngModelChange)="onVolumeInput($event)"
            (onSlideEnd)="onVolumeCommit($event)"
            [min]="0"
            [max]="100"
            [disabled]="muted()"
          />
        </div>
      </p-popover>
    </div>
  `,
})
export class MetronomeWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) preset!: MetronomePreset
  @Input({ required: true }) bpm!: number
  @Input() started = false
  @Input() paused = false
  @Input() compact = false

  private readonly engine = inject(MetronomeClickEngine)
  private readonly userSettingsService = inject(UserSettingsService)

  readonly muted = signal(false)
  readonly volume = signal(70)
  readonly pulsing = signal(false)
  private pulseTimeoutId: ReturnType<typeof setTimeout> | null = null

  readonly volumeIcon = computed(() => {
    if (this.muted()) return 'pi pi-volume-off'
    return this.volume() < 50 ? 'pi pi-volume-down' : 'pi pi-volume-up'
  })

  constructor() {
    this.engine.beat$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.pulsing.set(true)
      if (this.pulseTimeoutId) clearTimeout(this.pulseTimeoutId)
      this.pulseTimeoutId = setTimeout(() => this.pulsing.set(false), PULSE_DURATION_MS)
    })
  }

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.userSettingsService.get()
      this.muted.set(settings.metronomeMuted ?? false)
      this.volume.set(settings.metronomeVolume ?? 70)
      this.engine.setMuted(this.muted())
      this.engine.setVolume(this.volume())
    } catch {
      // keep defaults
    }
    // Toggling Maximized Mode destroys this component and mounts the other
    // (normal <-> compact) instance, so `started` can already be `true` on
    // this instance's very first change (ngOnChanges ignores firstChange —
    // that guard exists for the Empezar/Terminar transition, not this one).
    // Without this, maximizing mid-exercise would silently stop the click.
    if (this.started) {
      this.engine.start(this.preset, this.bpm)
      if (this.paused) this.engine.pause()
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['started'] && !changes['started'].firstChange) {
      if (changes['started'].currentValue === true) {
        this.engine.start(this.preset, this.bpm)
      } else if (changes['started'].currentValue === false) {
        this.engine.stop()
      }
    }
    if (changes['paused'] && !changes['paused'].firstChange) {
      if (changes['paused'].currentValue === true) {
        this.engine.pause()
      } else {
        this.engine.resume()
      }
    }
  }

  onMuteRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.onMutedChange(!this.muted())
  }

  onMutedChange(value: boolean): void {
    this.muted.set(value)
    this.engine.setMuted(value)
    void this.userSettingsService.updateMetronomeMuted(value).catch(() => {
      // best-effort persistence, same low-stakes convention as other toggles
    })
  }

  onVolumeInput(value: number): void {
    this.volume.set(value)
    this.engine.setVolume(value)
  }

  onVolumeCommit(_event: SliderSlideEndEvent): void {
    void this.userSettingsService.updateMetronomeVolume(this.volume()).catch(() => {
      // best-effort persistence
    })
  }

  ngOnDestroy(): void {
    this.engine.stop()
    if (this.pulseTimeoutId) clearTimeout(this.pulseTimeoutId)
  }
}
