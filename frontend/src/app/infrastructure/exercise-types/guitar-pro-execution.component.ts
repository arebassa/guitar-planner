import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  computed,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Popover } from 'primeng/popover'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import {
  DEFAULT_GUITAR_PRO_DISPLAY,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
  type GuitarProDisplaySize,
  type GuitarProDisplayZoom,
  type HeatmapColorScheme,
} from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'

export interface GuitarProPayloadV1 {
  version: 1
  filePath: string
  originalFilename: string
  trackIndex: number
  artist: string | null
  /** Computed by the backend at response time — not persisted in the stored payload. */
  url?: string
}

const PLAYBACK_SPEEDS = [50, 75, 100, 125] as const
type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

const WORKER_SCRIPT = '/assets/alphatab/alphaTab.worker.mjs'
const WORKLET_SCRIPT = '/assets/alphatab/alphaTab.worklet.mjs'

const HEATMAP_STRINGS = [1, 2, 3, 4, 5, 6]
const HEATMAP_MIN_FRET_TO = 12
// Opacity range for the 'singleAccent' scheme's least/most frequent position
// (ADR-0045's original single-accent behavior, kept as the default).
const HEATMAP_MIN_OPACITY_PCT = 25
const HEATMAP_MAX_OPACITY_PCT = 100
// New anchor color for the 'cyanRed'/'cyanAmberRed' gradients (ADR-0047).
const HEATMAP_RED = '#F43F5E'
// 5 fixed, non-interpolated colors for the 'categorical' scheme, by quintile.
const CATEGORICAL_COLORS = ['#22D3EE', '#34D399', '#FBBF24', '#FB923C', '#EF4444']

const SIZE_OPTIONS: GuitarProDisplaySize[] = ['compact', 'comfortable', 'full']
const ZOOM_OPTIONS: GuitarProDisplayZoom[] = [75, 100, 125, 150]
const HEATMAP_COLOR_SCHEME_OPTIONS: HeatmapColorScheme[] = [
  'singleAccent',
  'cyanRed',
  'cyanAmberRed',
  'categorical',
]

// AlphaTab's own default stretchForce is 1 — 'comfortable' keeps it unchanged.
const SIZE_STRETCH_FORCE: Record<GuitarProDisplaySize, number> = {
  compact: 0.65,
  comfortable: 1,
  full: 1.3,
}
const SIZE_MAX_HEIGHT: Record<GuitarProDisplaySize, string> = {
  compact: '40vh',
  comfortable: '60vh',
  full: 'none',
}

interface ScoreLike {
  tracks: {
    staves: {
      bars: {
        voices: {
          beats: {
            notes: { string: number; fret: number }[]
          }[]
        }[]
      }[]
    }[]
  }[]
}

interface HeatmapCount {
  string: number
  fret: number
  count: number
}

/** Walks every note of the given track and counts how often each (string, fret)
 *  position occurs across the whole piece. Colors are resolved separately
 *  (see `resolveHeatmapColor`) so changing the color scheme doesn't require
 *  re-walking the score. */
function computeHeatmapCounts(track: ScoreLike['tracks'][number]): {
  counts: HeatmapCount[]
  maxCount: number
} {
  const counts = new Map<string, number>()
  for (const staff of track.staves) {
    for (const bar of staff.bars) {
      for (const voice of bar.voices) {
        for (const beat of voice.beats) {
          for (const note of beat.notes) {
            if (note.string < 1 || note.fret < 0) continue
            const key = `${note.string}-${note.fret}`
            counts.set(key, (counts.get(key) ?? 0) + 1)
          }
        }
      }
    }
  }

  const maxCount = Math.max(1, ...counts.values())
  const result: HeatmapCount[] = []
  for (const [key, count] of counts) {
    const [stringPart, fretPart] = key.split('-')
    result.push({ string: Number(stringPart), fret: Number(fretPart), count })
  }
  return { counts: result, maxCount }
}

/** Maps a usage ratio (0..1) to a CSS color under the given scheme (ADR-0047). */
function resolveHeatmapColor(scheme: HeatmapColorScheme, ratio: number): string {
  switch (scheme) {
    case 'cyanRed': {
      const pct = Math.round((1 - ratio) * 100)
      return `color-mix(in srgb, var(--primary-color) ${pct}%, ${HEATMAP_RED})`
    }
    case 'cyanAmberRed': {
      if (ratio <= 0.5) {
        const t = ratio / 0.5
        const pct = Math.round((1 - t) * 100)
        return `color-mix(in srgb, var(--primary-color) ${pct}%, var(--warning-color))`
      }
      const t = (ratio - 0.5) / 0.5
      const pct = Math.round((1 - t) * 100)
      return `color-mix(in srgb, var(--warning-color) ${pct}%, var(--danger-color))`
    }
    case 'categorical': {
      const idx = Math.min(
        CATEGORICAL_COLORS.length - 1,
        Math.floor(ratio * CATEGORICAL_COLORS.length),
      )
      return CATEGORICAL_COLORS[idx]
    }
    case 'singleAccent':
    default: {
      const pct = Math.round(
        HEATMAP_MIN_OPACITY_PCT + ratio * (HEATMAP_MAX_OPACITY_PCT - HEATMAP_MIN_OPACITY_PCT),
      )
      return `color-mix(in srgb, var(--primary-color) ${pct}%, transparent)`
    }
  }
}

@Component({
  selector: 'app-guitar-pro-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message, Tooltip, Popover, FretboardSvgComponent],
  styles: [
    `
      .gp-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .gp-controls {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .gp-speed {
        display: flex;
        gap: 4px;
      }
      .speed-chip {
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color);
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 13px;
        cursor: pointer;
      }
      .speed-chip--active {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--primary-color-text);
      }
      .gp-tab-container {
        flex: 1 1 auto;
        overflow: auto;
        background: #fff;
        border-radius: var(--radius);
      }
      .gp-heatmap {
        padding: 16px;
        border-bottom: 1px solid var(--surface-border);
        display: flex;
        justify-content: center;
        flex-shrink: 0;
      }
      .gp-settings-panel {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 260px;
        padding: 4px;
      }
      .gp-settings-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .gp-settings-label {
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
      }
      .gp-chip-row {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
      }
    `,
  ],
  template: `
    @if (loadError()) {
      <p-message severity="error" [text]="'exercise.guitar_pro.execution.load_error' | translate" />
    } @else {
      <div class="gp-execution">
        <div class="gp-controls">
          <p-button
            [icon]="isPlaying() ? 'pi pi-pause' : 'pi pi-play'"
            [ariaLabel]="
              (isPlaying()
                ? 'exercise.guitar_pro.execution.pause'
                : 'exercise.guitar_pro.execution.play'
              ) | translate
            "
            [disabled]="!ready()"
            (onClick)="togglePlay()"
          />
          <div class="gp-speed">
            @for (s of speedOptions; track s) {
              <button
                type="button"
                class="speed-chip"
                [class.speed-chip--active]="speed() === s"
                [disabled]="!ready()"
                (click)="setSpeed(s)"
              >
                {{ s }}%
              </button>
            }
          </div>
          <p-button
            [outlined]="true"
            [severity]="showHeatmap() ? undefined : 'secondary'"
            icon="pi pi-th-large"
            [label]="'exercise.guitar_pro.execution.heatmap_toggle' | translate"
            [disabled]="!ready()"
            [pTooltip]="'exercise.guitar_pro.execution.heatmap_tooltip' | translate"
            tooltipPosition="bottom"
            (onClick)="toggleHeatmap()"
          />
          <p-button
            [text]="true"
            severity="secondary"
            icon="pi pi-cog"
            [ariaLabel]="'exercise.guitar_pro.execution.settings_toggle' | translate"
            [pTooltip]="'exercise.guitar_pro.execution.settings_tooltip' | translate"
            tooltipPosition="bottom"
            [disabled]="!ready()"
            (onClick)="settingsPanel.toggle($event)"
          />
        </div>
        <p-popover #settingsPanel>
          <div class="gp-settings-panel">
            <div class="gp-settings-group">
              <span class="gp-settings-label">{{
                'exercise.guitar_pro.execution.size_label' | translate
              }}</span>
              <div class="gp-chip-row">
                @for (opt of sizeOptions; track opt) {
                  <button
                    type="button"
                    class="speed-chip"
                    [class.speed-chip--active]="displayPrefs().size === opt"
                    (click)="setSize(opt)"
                  >
                    {{ 'exercise.guitar_pro.execution.size_' + opt | translate }}
                  </button>
                }
              </div>
            </div>
            <div class="gp-settings-group">
              <span class="gp-settings-label">{{
                'exercise.guitar_pro.execution.zoom_label' | translate
              }}</span>
              <div class="gp-chip-row">
                @for (z of zoomOptions; track z) {
                  <button
                    type="button"
                    class="speed-chip"
                    [class.speed-chip--active]="displayPrefs().zoom === z"
                    (click)="setZoom(z)"
                  >
                    {{ z }}%
                  </button>
                }
              </div>
            </div>
            <div class="gp-settings-group">
              <span class="gp-settings-label">{{
                'exercise.guitar_pro.execution.chord_diagrams_label' | translate
              }}</span>
              <div class="gp-chip-row">
                <button
                  type="button"
                  class="speed-chip"
                  [class.speed-chip--active]="displayPrefs().showChordDiagrams"
                  (click)="toggleShowChordDiagrams()"
                >
                  {{
                    (displayPrefs().showChordDiagrams
                      ? 'exercise.guitar_pro.execution.chord_diagrams_visible'
                      : 'exercise.guitar_pro.execution.chord_diagrams_hidden'
                    ) | translate
                  }}
                </button>
              </div>
            </div>
            <div class="gp-settings-group">
              <span class="gp-settings-label">{{
                'exercise.guitar_pro.execution.heatmap_color_label' | translate
              }}</span>
              <div class="gp-chip-row">
                @for (scheme of heatmapColorSchemeOptions; track scheme) {
                  <button
                    type="button"
                    class="speed-chip"
                    [class.speed-chip--active]="displayPrefs().heatmapColorScheme === scheme"
                    (click)="setHeatmapColorScheme(scheme)"
                  >
                    {{ 'exercise.guitar_pro.execution.heatmap_color_' + scheme | translate }}
                  </button>
                }
              </div>
            </div>
          </div>
        </p-popover>
        @if (showHeatmap()) {
          <div class="gp-heatmap">
            <app-fretboard-svg
              [fretFrom]="0"
              [fretTo]="heatmapFretTo()"
              [strings]="heatmapStrings"
              [markers]="heatmapMarkers()"
              size="lg"
            />
          </div>
        }
        <div
          #atContainer
          class="gp-tab-container"
          [style.max-height]="tabContainerMaxHeight()"
        ></div>
      </div>
    }
  `,
})
export class GuitarProExecutionComponent implements ExerciseExecutionComponent, OnInit, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()
  @Output() readonly guitarProDisplayChange = new EventEmitter<
    Partial<GuitarProDisplayPreferences>
  >()

  @ViewChild('atContainer') private container?: ElementRef<HTMLDivElement>

  readonly ready = signal(false)
  readonly loadError = signal(false)
  readonly isPlaying = signal(false)
  readonly speed = signal<PlaybackSpeed>(100)
  readonly speedOptions = PLAYBACK_SPEEDS

  readonly displayPrefs = signal<GuitarProDisplayPreferences>(DEFAULT_GUITAR_PRO_DISPLAY)
  readonly sizeOptions = SIZE_OPTIONS
  readonly zoomOptions = ZOOM_OPTIONS
  readonly heatmapColorSchemeOptions = HEATMAP_COLOR_SCHEME_OPTIONS

  readonly showHeatmap = signal(false)
  private readonly heatmapCounts = signal<HeatmapCount[]>([])
  private readonly heatmapMaxCount = signal(1)
  readonly heatmapMarkers = computed<FretboardMarker[]>(() => {
    const scheme = this.displayPrefs().heatmapColorScheme
    const maxCount = this.heatmapMaxCount()
    return this.heatmapCounts().map((c) => ({
      string: c.string,
      fret: c.fret,
      color: resolveHeatmapColor(scheme, c.count / maxCount),
    }))
  })
  readonly heatmapStrings = HEATMAP_STRINGS

  private api?: import('@coderline/alphatab').AlphaTabApi
  private alphaTabModule?: typeof import('@coderline/alphatab')

  async ngOnInit(): Promise<void> {
    this.displayPrefs.set(this.guitarProDisplay ?? DEFAULT_GUITAR_PRO_DISPLAY)

    const gpPayload = this.payload as unknown as GuitarProPayloadV1
    const url = gpPayload.url
    const trackIndex = gpPayload.trackIndex ?? 0
    if (!url) {
      this.loadError.set(true)
      return
    }

    try {
      const alphaTab = await import('@coderline/alphatab')
      this.alphaTabModule = alphaTab

      // AlphaTab's own worker auto-detection (based on import.meta.url) does
      // not resolve correctly under Angular's esbuild-based bundler — point
      // it explicitly at the assets copied via angular.json instead.
      alphaTab.Environment.initializeMain(
        (_settings, nameHint) => new Worker(WORKER_SCRIPT, { type: 'module', name: nameHint }),
        (context) => context.audioWorklet.addModule(WORKLET_SCRIPT),
      )

      const api = new alphaTab.AlphaTabApi(this.container!.nativeElement, {
        core: {
          fontDirectory: '/assets/alphatab/font/',
          useWorkers: true,
        },
        player: {
          playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
          soundFont: '/assets/alphatab/soundfont/sonivox.sf2',
          outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
        },
      })
      this.api = api
      this.applyDisplaySettings()

      api.error.on(() => this.loadError.set(true))
      api.scoreLoaded.on((score) => {
        const track = score.tracks[trackIndex]
        if (track) {
          api.renderTracks([track])
          const { counts, maxCount } = computeHeatmapCounts(
            track as unknown as ScoreLike['tracks'][number],
          )
          this.heatmapCounts.set(counts)
          this.heatmapMaxCount.set(maxCount)
        } else {
          this.loadError.set(true)
        }
      })
      api.renderFinished.on(() => this.ready.set(true))
      api.playerStateChanged.on((e) => {
        this.isPlaying.set(e.state === alphaTab.synth.PlayerState.Playing)
      })

      const res = await fetch(url)
      if (!res.ok) throw new Error('Could not fetch the Guitar Pro file')
      const buf = await res.arrayBuffer()
      api.load(new Uint8Array(buf))
    } catch {
      this.loadError.set(true)
    }
  }

  togglePlay(): void {
    this.api?.playPause()
  }

  setSpeed(speed: PlaybackSpeed): void {
    this.speed.set(speed)
    if (this.api) this.api.playbackSpeed = speed / 100
  }

  toggleHeatmap(): void {
    this.showHeatmap.update((v) => !v)
  }

  heatmapFretTo(): number {
    const usedFrets = this.heatmapMarkers().map((m) => m.fret)
    return Math.max(HEATMAP_MIN_FRET_TO, ...usedFrets)
  }

  tabContainerMaxHeight(): string {
    return SIZE_MAX_HEIGHT[this.displayPrefs().size]
  }

  setSize(size: GuitarProDisplaySize): void {
    this.updateDisplayPref('size', size)
  }

  setZoom(zoom: GuitarProDisplayZoom): void {
    this.updateDisplayPref('zoom', zoom)
  }

  toggleShowChordDiagrams(): void {
    this.updateDisplayPref('showChordDiagrams', !this.displayPrefs().showChordDiagrams)
  }

  setHeatmapColorScheme(scheme: HeatmapColorScheme): void {
    this.updateDisplayPref('heatmapColorScheme', scheme)
  }

  private updateDisplayPref<K extends keyof GuitarProDisplayPreferences>(
    key: K,
    value: GuitarProDisplayPreferences[K],
  ): void {
    this.displayPrefs.update((prefs) => ({ ...prefs, [key]: value }))
    this.guitarProDisplayChange.emit({ [key]: value } as Partial<GuitarProDisplayPreferences>)
    if (key !== 'heatmapColorScheme') this.applyDisplaySettings()
  }

  private applyDisplaySettings(): void {
    if (!this.api || !this.alphaTabModule) return
    const prefs = this.displayPrefs()
    this.api.settings.display.scale = prefs.zoom / 100
    this.api.settings.display.stretchForce = SIZE_STRETCH_FORCE[prefs.size]
    this.api.settings.notation.elements.set(
      this.alphaTabModule.NotationElement.ChordDiagrams,
      prefs.showChordDiagrams,
    )
    this.api.updateSettings()
    this.api.render()
  }

  finish(): void {
    this.api?.pause()
    this.completed.emit(null)
  }

  ngOnDestroy(): void {
    this.api?.destroy()
  }
}
