import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import type { ExecutionKeybindings } from '../../domain/user-settings'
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
// Opacity range for the least/most frequently used position — a single accent
// color at varying intensity, not a multi-color gradient (ADR-0045).
const HEATMAP_MIN_OPACITY_PCT = 25
const HEATMAP_MAX_OPACITY_PCT = 100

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

/** Walks every note of the given track and counts how often each (string, fret)
 *  position occurs across the whole piece, then maps that count to a
 *  FretboardMarker whose opacity reflects relative frequency. */
function buildHeatmapMarkers(track: ScoreLike['tracks'][number]): FretboardMarker[] {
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
  const markers: FretboardMarker[] = []
  for (const [key, count] of counts) {
    const [stringPart, fretPart] = key.split('-')
    const opacityPct =
      HEATMAP_MIN_OPACITY_PCT +
      (count / maxCount) * (HEATMAP_MAX_OPACITY_PCT - HEATMAP_MIN_OPACITY_PCT)
    markers.push({
      string: Number(stringPart),
      fret: Number(fretPart),
      color: `color-mix(in srgb, var(--primary-color) ${Math.round(opacityPct)}%, transparent)`,
    })
  }
  return markers
}

@Component({
  selector: 'app-guitar-pro-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message, Tooltip, FretboardSvgComponent],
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
        </div>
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
        <div #atContainer class="gp-tab-container"></div>
      </div>
    }
  `,
})
export class GuitarProExecutionComponent implements ExerciseExecutionComponent, OnInit, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  @ViewChild('atContainer') private container?: ElementRef<HTMLDivElement>

  readonly ready = signal(false)
  readonly loadError = signal(false)
  readonly isPlaying = signal(false)
  readonly speed = signal<PlaybackSpeed>(100)
  readonly speedOptions = PLAYBACK_SPEEDS

  readonly showHeatmap = signal(false)
  readonly heatmapMarkers = signal<FretboardMarker[]>([])
  readonly heatmapStrings = HEATMAP_STRINGS

  private api?: import('@coderline/alphatab').AlphaTabApi

  async ngOnInit(): Promise<void> {
    const gpPayload = this.payload as unknown as GuitarProPayloadV1
    const url = gpPayload.url
    const trackIndex = gpPayload.trackIndex ?? 0
    if (!url) {
      this.loadError.set(true)
      return
    }

    try {
      const alphaTab = await import('@coderline/alphatab')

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

      api.error.on(() => this.loadError.set(true))
      api.scoreLoaded.on((score) => {
        const track = score.tracks[trackIndex]
        if (track) {
          api.renderTracks([track])
          this.heatmapMarkers.set(
            buildHeatmapMarkers(track as unknown as ScoreLike['tracks'][number]),
          )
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

  finish(): void {
    this.api?.pause()
    this.completed.emit(null)
  }

  ngOnDestroy(): void {
    this.api?.destroy()
  }
}
