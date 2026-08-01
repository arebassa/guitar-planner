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
      /* Without this, the <app-metronome-widget> host element (not the
         inner .metronome-widget div) is the actual flex item inside
         .exercise-shell__criterion-row — align-items: stretch grows the
         host's own box, but the inner div's height stays auto/content-
         driven, so the visible card border never reflects the stretch.
         display: contents removes the host's own box, promoting
         .metronome-widget to be the direct flex item instead. */
      :host {
        display: contents;
      }
    `,
    `
      .metronome-widget {
        position: relative;
        flex-shrink: 0;
        width: 160px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 6px 16px 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }

      /* Absorbs all the extra height .exercise-shell__criterion-row's
         align-items: stretch gives this card, centering the ring within it
         — simpler and more predictable than a justify-content/auto-margin
         combination on .metronome-widget itself, which fought with having
         a p-popover as an extra (invisible) flex child. display: contents
         in compact mode makes this fully transparent to that variant's own
         horizontal row layout, unaffected. */
      .metronome-widget__ring-wrap {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .metronome-widget--compact .metronome-widget__ring-wrap {
        display: contents;
      }

      .metronome-widget__ring {
        width: 100px;
        height: 100px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--surface-ground);
        /* Matches app-criterion-progress-ring's normal-size stroke-width
           (6) now that this card has room for it — was 3px. */
        border: 6px solid var(--surface-border);
        color: var(--text-color);
        font-size: 28px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        transition:
          background-color 0.1s ease,
          border-color 0.1s ease,
          color 0.1s ease;
      }

      .metronome-widget__ring--pulsing {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--primary-color-text);
      }

      .metronome-widget__ring--paused {
        opacity: 0.5;
      }

      .metronome-widget__bpm-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }

      .metronome-widget__footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
      }

      .metronome-widget__name {
        font-size: var(--text-sm);
        line-height: 1;
        padding: 0;
        margin: 0;
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        min-width: 0;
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
        width: 102px;
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        gap: 8px;
        padding: 8px 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      }

      .metronome-widget--compact .metronome-widget__ring {
        width: 32px;
        height: 32px;
        border-width: 2px;
        font-size: var(--text-xs);
      }

      @media (max-width: 767px) {
        .metronome-widget:not(.metronome-widget--compact) {
          width: 100%;
        }
      }

      /* p-popover renders its host element in place even though its actual
         panel is teleported to an overlay elsewhere — left alone, it's an
         invisible third flex child of .metronome-widget, competing with
         .metronome-widget__ring-wrap for the flex: 1 free space instead of
         leaving all of it to the ring. Positioning is driven by the click
         event's target (see (onClick)="volumePanel.toggle($event)"), not
         by this host element's own position, so removing it from flow
         doesn't affect where the panel actually opens. */
      .metronome-widget > p-popover {
        position: absolute;
      }
    `,
  ],
  template: `
    <div class="metronome-widget" [class.metronome-widget--compact]="compact">
      <div class="metronome-widget__ring-wrap">
        <div
          class="metronome-widget__ring"
          [class.metronome-widget__ring--pulsing]="pulsing()"
          [class.metronome-widget__ring--idle]="!started"
          [class.metronome-widget__ring--paused]="paused"
        >
          <span class="metronome-widget__pulse">{{ pulseLabel() }}</span>
        </div>
      </div>

      @if (!compact) {
        <span class="metronome-widget__bpm-label">
          {{ 'execution.exercise.bpm' | translate: { value: currentBpm() } }}
        </span>
      }

      @if (!compact) {
        <div class="metronome-widget__footer">
          <span class="metronome-widget__name">{{ preset.name }}</span>
          <p-button
            [text]="true"
            [rounded]="true"
            severity="secondary"
            size="small"
            [icon]="volumeIcon()"
            [ariaLabel]="'execution.metronome.volume' | translate"
            [pTooltip]="'execution.metronome.volume' | translate"
            tooltipPosition="bottom"
            (onClick)="volumePanel.toggle($event)"
          />
        </div>
      } @else {
        <p-button
          [text]="true"
          [rounded]="true"
          severity="secondary"
          size="small"
          [icon]="volumeIcon()"
          [ariaLabel]="'execution.metronome.volume' | translate"
          (onClick)="volumePanel.toggle($event)"
        />
      }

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
  /** Starts at 0 — immediately overwritten by `ngOnChanges`'s first `bpm`
   *  change, which fires before `ngOnInit` (standard Angular lifecycle
   *  order), so the BPM line never actually renders this placeholder. */
  readonly currentBpm = signal(0)
  /** 0-based index into `preset.beats[]` (ADR-0069). Starts at 0 (first
   *  pulse) — overwritten by each `beat$` emission's own `beatIndex`, and
   *  reset to 0 whenever `ngOnChanges` sees the `preset` Input change. */
  readonly beatIndex = signal(0)
  /** `preset.beats.length` (ADR-0069). Starts at the placeholder `4` for the
   *  same reason `currentBpm` starts at `0` — immediately overwritten by
   *  `ngOnChanges`'s first `preset` change, which fires before `ngOnInit`. */
  readonly beatsPerBar = signal(4)
  /** The ring's actual displayed text, e.g. `"2/4"` (ADR-0069). */
  readonly pulseLabel = computed(() => `${this.beatIndex() + 1}/${this.beatsPerBar()}`)
  private pulseTimeoutId: ReturnType<typeof setTimeout> | null = null

  readonly volumeIcon = computed(() => {
    if (this.muted()) return 'pi pi-volume-off'
    return this.volume() < 50 ? 'pi pi-volume-down' : 'pi pi-volume-up'
  })

  constructor() {
    this.engine.beat$.pipe(takeUntilDestroyed()).subscribe((event) => {
      this.pulsing.set(true)
      this.currentBpm.set(event.bpm)
      this.beatIndex.set(event.beatIndex)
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
    // Unlike started/paused, this is not gated on !firstChange — it must
    // also run on the very first assignment so the badge shows the real
    // bpm instead of the 0 placeholder before the first beat$ emission.
    // The shell reuses one widget instance across every PlannedExercise in
    // a Practice, so `bpm` genuinely changes again later too (ADR-0066) —
    // without resetting here, the badge would carry over the previous
    // exercise's last-clicked (possibly Ramp-elevated) bpm.
    if (changes['bpm']) {
      this.currentBpm.set(changes['bpm'].currentValue)
    }
    // Same "must also run on the very first assignment" reasoning as `bpm`
    // above (ADR-0069) — the shell reuses this instance across every
    // PlannedExercise in a Practice, so a new `preset` (and therefore a new
    // pulse count) is a legitimate mid-lifetime change, not just an init
    // concern. Without this, moving to a Planned Exercise with a different
    // time signature would show a stale `total` and a numerator that didn't
    // start at 1 until that preset's own first click.
    if (changes['preset']) {
      const newPreset = changes['preset'].currentValue as MetronomePreset
      this.beatsPerBar.set(newPreset.beats.length)
      this.beatIndex.set(0)
    }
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
