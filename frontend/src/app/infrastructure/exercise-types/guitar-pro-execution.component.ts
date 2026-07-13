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

@Component({
  selector: 'app-guitar-pro-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message],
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
    `,
  ],
  template: `
    @if (loadError()) {
      <p-message severity="error" [text]="'guitar_pro.execution.load_error' | translate" />
    } @else {
      <div class="gp-execution">
        <div class="gp-controls">
          <p-button
            [icon]="isPlaying() ? 'pi pi-pause' : 'pi pi-play'"
            [ariaLabel]="
              (isPlaying() ? 'guitar_pro.execution.pause' : 'guitar_pro.execution.play') | translate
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
        </div>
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
        if (track) api.renderTracks([track])
        else this.loadError.set(true)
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

  finish(): void {
    this.api?.pause()
    this.completed.emit(null)
  }

  ngOnDestroy(): void {
    this.api?.destroy()
  }
}
