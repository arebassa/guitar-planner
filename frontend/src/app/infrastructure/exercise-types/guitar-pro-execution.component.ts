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
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Popover } from 'primeng/popover'
import { Slider, type SliderSlideEndEvent } from 'primeng/slider'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import {
  ALPHATAB_WORKER_SCRIPT,
  ALPHATAB_WORKLET_SCRIPT,
  ALPHATAB_FONT_DIRECTORY,
  ALPHATAB_SOUNDFONT,
} from '../shared/alphatab-assets'
import {
  DEFAULT_GUITAR_PRO_DISPLAY,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
  type GuitarProDisplaySize,
  type HeatmapColorScheme,
  type HeatmapLabelMode,
  type HeatmapRootSource,
} from '../../domain/user-settings'
import { CHROMATIC_ROOTS, INTERVAL_LABELS, type ChromaticRoot } from '../../domain/scale'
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
const ZOOM_MIN = 50
const ZOOM_MAX = 200
const ZOOM_STEP = 5
const HEATMAP_COLOR_SCHEME_OPTIONS: HeatmapColorScheme[] = [
  'singleAccent',
  'cyanRed',
  'cyanAmberRed',
  'categorical',
]
const HEATMAP_LABEL_MODE_OPTIONS: HeatmapLabelMode[] = ['none', 'count', 'note', 'interval']
const HEATMAP_ROOT_SOURCE_OPTIONS: HeatmapRootSource[] = ['auto', 'manual']
const MANUAL_ROOT_OPTIONS: ChromaticRoot[] = [...CHROMATIC_ROOTS]

// Standard EADGBE tuning: string 1 (high e) = E4 ... string 6 (low E) = E2 — the
// same semitone table `ScaleFingeringDiagramComponent` uses. Duplicated locally
// rather than shared: this codebase already independently re-derives this same
// small computation in 4 other fretboard-related components (no existing utility
// to reuse), see ADR-0047 amendment.
const OPEN_NOTE_SEMITONES = [4, 11, 7, 2, 9, 4] // strings 1–6

function noteAtPosition(str: number, fret: number): ChromaticRoot {
  const open = OPEN_NOTE_SEMITONES[str - 1]
  const semitone = (open + fret) % 12
  return CHROMATIC_ROOTS[semitone]
}

function intervalFromRoot(root: ChromaticRoot, str: number, fret: number): string {
  const rootIdx = CHROMATIC_ROOTS.indexOf(root)
  const noteIdx = CHROMATIC_ROOTS.indexOf(noteAtPosition(str, fret))
  const interval = (noteIdx - rootIdx + 12) % 12
  return INTERVAL_LABELS[interval]
}

/** Circle-of-fifths math over the Guitar Pro file's own declared key signature
 *  (`Bar.keySignature`: -7..7, `Bar.keySignatureType`: 0=Major/1=Minor) — exact
 *  music theory over data the file itself declares, not a key-detection guess.
 *  Only as accurate as that file's own metadata (ADR-0047 amendment). */
function rootFromKeySignature(keySignature: number, keySignatureType: number): ChromaticRoot {
  const majorSemitone = (((7 * keySignature) % 12) + 12) % 12
  const semitone = keySignatureType === 1 ? (((majorSemitone - 3) % 12) + 12) % 12 : majorSemitone
  return CHROMATIC_ROOTS[semitone]
}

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
 *  re-walking the score.
 *
 *  AlphaTab's `Note.string` numbers strings from the LOWEST string up (1 = low
 *  E, increasing towards the highest string) — documented on `Note.string`
 *  itself. Every other string-numbered thing in this app (`FretboardMarker`,
 *  `app-fretboard-svg`'s `STRING_NAMES`, `ScaleFingeringDiagramComponent`'s
 *  tuning table) numbers the OPPOSITE way (1 = highest string / high e, at the
 *  top of the diagram). `stringCount + 1 - note.string` converts between the
 *  two; `stringCount` comes from the real track's tuning length rather than a
 *  hardcoded 6, though every consumer here only ever renders 6 strings. */
function computeHeatmapCounts(
  track: ScoreLike['tracks'][number],
  stringCount: number,
): {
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
            const displayString = stringCount + 1 - note.string
            const key = `${displayString}-${note.fret}`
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

/** Resolves the text shown inside a heatmap marker, independent of its color. */
function resolveHeatmapLabel(
  mode: HeatmapLabelMode,
  root: ChromaticRoot,
  c: HeatmapCount,
): string | undefined {
  switch (mode) {
    case 'count':
      return String(c.count)
    case 'note':
      return noteAtPosition(c.string, c.fret)
    case 'interval':
      return intervalFromRoot(root, c.string, c.fret)
    case 'none':
    default:
      return undefined
  }
}

// Only these prefs affect AlphaTab's own rendering — heatmap-only prefs
// (color/label/root) never need `applyDisplaySettings()`.
const ALPHATAB_AFFECTING_KEYS = new Set<keyof GuitarProDisplayPreferences>([
  'size',
  'zoom',
  'showChordDiagrams',
])

@Component({
  selector: 'app-guitar-pro-execution',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Message,
    Popover,
    Slider,
    Tooltip,
    FormsModule,
    FretboardSvgComponent,
  ],
  styles: [
    `
      .gp-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .gp-controls {
        display: flex;
        flex-wrap: wrap;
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
              <span class="gp-settings-label"
                >{{ 'exercise.guitar_pro.execution.zoom_label' | translate }}:
                {{ displayPrefs().zoom }}%</span
              >
              <p-slider
                [ngModel]="displayPrefs().zoom"
                (ngModelChange)="onZoomInput($event)"
                (onSlideEnd)="onZoomCommit($event)"
                [min]="zoomMin"
                [max]="zoomMax"
                [step]="zoomStep"
              />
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
            <div class="gp-settings-group">
              <span class="gp-settings-label">{{
                'exercise.guitar_pro.execution.heatmap_label_mode_label' | translate
              }}</span>
              <div class="gp-chip-row">
                @for (mode of heatmapLabelModeOptions; track mode) {
                  <button
                    type="button"
                    class="speed-chip"
                    [class.speed-chip--active]="displayPrefs().heatmapLabelMode === mode"
                    (click)="setHeatmapLabelMode(mode)"
                  >
                    {{ 'exercise.guitar_pro.execution.heatmap_label_mode_' + mode | translate }}
                  </button>
                }
              </div>
            </div>
            @if (displayPrefs().heatmapLabelMode === 'interval') {
              <div class="gp-settings-group">
                <span class="gp-settings-label">{{
                  'exercise.guitar_pro.execution.heatmap_root_source_label' | translate
                }}</span>
                <div class="gp-chip-row">
                  @for (source of heatmapRootSourceOptions; track source) {
                    <button
                      type="button"
                      class="speed-chip"
                      [class.speed-chip--active]="displayPrefs().heatmapRootSource === source"
                      (click)="setHeatmapRootSource(source)"
                    >
                      {{
                        'exercise.guitar_pro.execution.heatmap_root_source_' + source | translate
                      }}
                    </button>
                  }
                </div>
              </div>
              @if (displayPrefs().heatmapRootSource === 'manual') {
                <div class="gp-settings-group">
                  <span class="gp-settings-label">{{
                    'exercise.guitar_pro.execution.heatmap_manual_root_label' | translate
                  }}</span>
                  <div class="gp-chip-row">
                    @for (root of manualRootOptions; track root) {
                      <button
                        type="button"
                        class="speed-chip"
                        [class.speed-chip--active]="displayPrefs().heatmapManualRoot === root"
                        (click)="setHeatmapManualRoot(root)"
                      >
                        {{ root }}
                      </button>
                    }
                  </div>
                </div>
              }
            }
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
              [maximized]="maximized"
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
  @Input() maximized = false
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
  readonly zoomMin = ZOOM_MIN
  readonly zoomMax = ZOOM_MAX
  readonly zoomStep = ZOOM_STEP
  readonly heatmapColorSchemeOptions = HEATMAP_COLOR_SCHEME_OPTIONS
  readonly heatmapLabelModeOptions = HEATMAP_LABEL_MODE_OPTIONS
  readonly heatmapRootSourceOptions = HEATMAP_ROOT_SOURCE_OPTIONS
  readonly manualRootOptions = MANUAL_ROOT_OPTIONS

  readonly showHeatmap = signal(false)
  private readonly heatmapCounts = signal<HeatmapCount[]>([])
  private readonly heatmapMaxCount = signal(1)
  /** Tonic derived from the file's own key signature (ADR-0047 amendment);
   *  only used when `heatmapRootSource === 'auto'` and `heatmapLabelMode === 'interval'`. */
  private readonly autoRoot = signal<ChromaticRoot>('C')
  readonly heatmapMarkers = computed<FretboardMarker[]>(() => {
    const prefs = this.displayPrefs()
    const maxCount = this.heatmapMaxCount()
    const root = prefs.heatmapRootSource === 'manual' ? prefs.heatmapManualRoot : this.autoRoot()
    return this.heatmapCounts().map((c) => ({
      string: c.string,
      fret: c.fret,
      color: resolveHeatmapColor(prefs.heatmapColorScheme, c.count / maxCount),
      label: resolveHeatmapLabel(prefs.heatmapLabelMode, root, c),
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
        (_settings, nameHint) =>
          new Worker(ALPHATAB_WORKER_SCRIPT, { type: 'module', name: nameHint }),
        (context) => context.audioWorklet.addModule(ALPHATAB_WORKLET_SCRIPT),
      )

      const api = new alphaTab.AlphaTabApi(this.container!.nativeElement, {
        core: {
          fontDirectory: ALPHATAB_FONT_DIRECTORY,
          useWorkers: true,
        },
        player: {
          playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
          soundFont: ALPHATAB_SOUNDFONT,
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
          const firstBar = track.staves[0]?.bars[0]
          if (firstBar) {
            this.autoRoot.set(
              rootFromKeySignature(firstBar.keySignature, firstBar.keySignatureType),
            )
          }
          const stringCount = track.staves[0]?.tuning.length ?? 6
          const { counts, maxCount } = computeHeatmapCounts(
            track as unknown as ScoreLike['tracks'][number],
            stringCount,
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

  /** Live slider drag — updates the displayed % and the slider handle, but
   *  doesn't re-render AlphaTab or persist on every tick (only on release). */
  onZoomInput(zoom: number): void {
    this.displayPrefs.update((prefs) => ({ ...prefs, zoom }))
  }

  /** Drag released — apply the final zoom to AlphaTab and persist it. */
  onZoomCommit(event: SliderSlideEndEvent): void {
    const zoom = event.value ?? this.displayPrefs().zoom
    this.displayPrefs.update((prefs) => ({ ...prefs, zoom }))
    this.guitarProDisplayChange.emit({ zoom })
    this.applyDisplaySettings()
  }

  toggleShowChordDiagrams(): void {
    this.updateDisplayPref('showChordDiagrams', !this.displayPrefs().showChordDiagrams)
  }

  setHeatmapColorScheme(scheme: HeatmapColorScheme): void {
    this.updateDisplayPref('heatmapColorScheme', scheme)
  }

  setHeatmapLabelMode(mode: HeatmapLabelMode): void {
    this.updateDisplayPref('heatmapLabelMode', mode)
  }

  setHeatmapRootSource(source: HeatmapRootSource): void {
    this.updateDisplayPref('heatmapRootSource', source)
  }

  setHeatmapManualRoot(root: ChromaticRoot): void {
    this.updateDisplayPref('heatmapManualRoot', root)
  }

  private updateDisplayPref<K extends keyof GuitarProDisplayPreferences>(
    key: K,
    value: GuitarProDisplayPreferences[K],
  ): void {
    this.displayPrefs.update((prefs) => ({ ...prefs, [key]: value }))
    this.guitarProDisplayChange.emit({ [key]: value } as Partial<GuitarProDisplayPreferences>)
    if (ALPHATAB_AFFECTING_KEYS.has(key)) this.applyDisplaySettings()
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

  /** No-op: AlphaTab already renders independently of student readiness in
   *  `ngOnInit`, and playback itself is already controlled manually via its
   *  own transport buttons regardless of exercise "start". See ADR-0049. */
  start(): void {}

  /** The session's pause stops the player too (issue #643). No resume(): the
   *  student presses play again, and there is no second pause button. */
  pause(): void {
    this.api?.pause()
  }

  finish(): void {
    this.api?.pause()
    this.completed.emit(null)
  }

  ngOnDestroy(): void {
    this.api?.destroy()
  }
}
