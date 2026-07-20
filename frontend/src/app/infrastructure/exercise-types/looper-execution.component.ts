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
import { ProgressSpinner } from 'primeng/progressspinner'
import { Slider } from 'primeng/slider'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'
import type { LooperLoopSegment, LooperMediaSource, LooperPayloadV1 } from '../../domain/looper'

/**
 * Native `<audio>`/`<video>` playback for the 'uploaded'/'external_url'
 * origins (issue #397, ADR-0051) — both play through the exact same code
 * path since 'external_url' is just a URL the element points at directly.
 * 'youtube' playback (IFrame Player API) ships in #398; until then this
 * component shows the same "not ready" message the whole type showed before
 * #397, rather than running the native media state machine against
 * something that isn't an <audio>/<video> element.
 */
@Component({
  selector: 'app-looper-execution',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, Message, ProgressSpinner, Slider],
  styles: [
    `
      .looper-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .looper-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .segment-counter {
        font-family: var(--font-mono, monospace);
        color: var(--text-color-secondary);
      }
      .segment-title {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 600;
      }
      .bpm-reference {
        margin-left: auto;
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
      }
      .player-area {
        position: relative;
        flex: 1;
        min-height: 200px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #000;
      }
      .native-media {
        width: 100%;
        height: 100%;
      }
      .hidden {
        display: none;
      }
      .audio-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        color: var(--text-color-secondary);
      }
      .audio-icon {
        font-size: 64px;
      }
      .audio-filename {
        font-size: var(--text-sm);
      }
      .player-loading-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
      .segment-control-panel {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .progress-track {
        height: 8px;
        border-radius: 4px;
        background: var(--surface-border);
        cursor: pointer;
        position: relative;
      }
      .progress-fill {
        height: 100%;
        border-radius: 4px;
        background: var(--primary-color);
        transition: width 0.1s linear;
      }
      .time-readout {
        font-family: var(--font-mono, monospace);
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        text-align: right;
      }
      .rep-counter {
        text-align: center;
        font-weight: 600;
        color: var(--text-color);
      }
      .rate-control {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .rate-label {
        color: var(--text-color-secondary);
        font-size: var(--text-sm);
      }
      .rate-control p-slider {
        flex: 1;
      }
      .rate-value {
        font-family: var(--font-mono, monospace);
        min-width: 40px;
        text-align: right;
      }
      .segment-chip-strip {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding: 8px 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .seg-chip {
        border: none;
        padding: 2px 8px;
        border-radius: 4px;
        background: var(--surface-card);
        outline: 1px solid var(--surface-border);
        font-size: 0.85rem;
        color: var(--text-color);
        white-space: nowrap;
        cursor: pointer;
      }
      .seg-chip--current {
        background: var(--primary-color);
        color: var(--primary-color-text, #06202a);
        outline-color: var(--primary-color);
        font-weight: 700;
      }
      .looper-error {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        padding: 48px 16px;
      }
      @media (max-width: 479px) {
        .looper-header {
          flex-direction: column;
          align-items: flex-start;
        }
        .bpm-reference {
          margin-left: 0;
        }
        .player-area {
          min-height: 160px;
        }
        .rate-control {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <div class="looper-execution">
      @if (mediaSource.origin === 'youtube') {
        <div class="looper-error">
          <p-message severity="info">{{
            'exercise.looper.execution.not_ready' | translate
          }}</p-message>
        </div>
      } @else if (loadState() === 'error') {
        <div class="looper-error">
          <p-message severity="error">{{
            'exercise.looper.execution.load_error' | translate
          }}</p-message>
          <p-button
            [label]="'exercise.looper.execution.retry' | translate"
            icon="pi pi-refresh"
            (onClick)="retryLoad()"
          />
        </div>
      } @else {
        <div class="looper-header">
          <span class="segment-counter">{{ selectedIndex() + 1 }} / {{ segments.length }}</span>
          <span class="segment-title">{{ segmentLabel() }}</span>
          @if (bpm) {
            <span class="bpm-reference">{{ bpm }} bpm</span>
          }
        </div>

        <div class="player-area">
          @if (loadState() === 'loading') {
            <p-progressspinner [strokeWidth]="'3'" styleClass="player-loading-spinner" />
          }

          @switch (mediaSource.mediaKind) {
            @case ('video') {
              <video
                #mediaEl
                class="native-media"
                [class.hidden]="loadState() !== 'ready'"
                [src]="mediaSource.url"
                [controls]="false"
                playsinline
                (loadedmetadata)="onMediaReady()"
                (error)="onMediaError()"
                (timeupdate)="onNativeTimeUpdate()"
                (play)="isPlaying.set(true)"
                (pause)="isPlaying.set(false)"
              ></video>
            }
            @case ('audio') {
              <div class="audio-placeholder" [class.hidden]="loadState() !== 'ready'">
                <i class="pi pi-volume-up audio-icon"></i>
                <span class="audio-filename">{{ filenameFrom(mediaSource.url ?? '') }}</span>
                <audio
                  #mediaEl
                  [src]="mediaSource.url"
                  [controls]="false"
                  (loadedmetadata)="onMediaReady()"
                  (error)="onMediaError()"
                  (timeupdate)="onNativeTimeUpdate()"
                  (play)="isPlaying.set(true)"
                  (pause)="isPlaying.set(false)"
                ></audio>
              </div>
            }
          }
        </div>

        <div class="segment-control-panel">
          <div
            class="progress-track"
            (click)="onProgressBarClick($event)"
            (mousedown)="onProgressBarDragStart($event)"
          >
            <div class="progress-fill" [style.width.%]="progressPercent()"></div>
          </div>
          <div class="time-readout">
            <span>{{ formatTime(currentTime()) }} / {{ formatTime(selectedSegment().end) }}</span>
          </div>

          <div class="rep-counter">
            @if (selectedSegment().repeatCount === 'infinite') {
              <span>{{
                'exercise.looper.execution.rep_infinite' | translate: { n: repsCompleted() + 1 }
              }}</span>
            } @else {
              <span>{{
                'exercise.looper.execution.rep_counted'
                  | translate
                    : { current: repsCompleted() + 1, total: selectedSegment().repeatCount }
              }}</span>
            }
          </div>

          <div class="rate-control">
            <span class="rate-label">{{ 'exercise.looper.execution.speed' | translate }}</span>
            <p-slider
              [ngModel]="playbackRateOverride()"
              [ngModelOptions]="{ standalone: true }"
              [min]="0.25"
              [max]="2"
              [step]="0.05"
              (onChange)="onRateChange($event.value)"
            />
            <span class="rate-value">{{ playbackRateOverride() }}x</span>
          </div>

          <p-button
            [label]="'exercise.looper.execution.next_segment' | translate"
            icon="pi pi-step-forward"
            iconPos="right"
            severity="secondary"
            (onClick)="nextSegment()"
          />
        </div>

        <div class="segment-chip-strip">
          @for (seg of segments; track $index; let i = $index) {
            <button
              type="button"
              class="seg-chip"
              [class.seg-chip--current]="i === selectedIndex()"
              (click)="selectSegment(i)"
            >
              {{ seg.label?.trim() || formatTime(seg.start) + '–' + formatTime(seg.end) }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class LooperExecutionComponent implements ExerciseExecutionComponent, OnInit, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  @ViewChild('mediaEl') private mediaEl?: ElementRef<HTMLVideoElement | HTMLAudioElement>

  get typedPayload(): LooperPayloadV1 {
    return this.payload as unknown as LooperPayloadV1
  }
  get mediaSource(): LooperMediaSource {
    return this.typedPayload.mediaSource
  }
  get segments(): LooperLoopSegment[] {
    return this.typedPayload.segments
  }

  readonly loadState = signal<'loading' | 'ready' | 'error'>('loading')

  readonly selectedIndex = signal(0)
  readonly selectedSegment = computed<LooperLoopSegment>(() => this.segments[this.selectedIndex()])

  readonly repsCompleted = signal(0)
  readonly currentTime = signal(0)
  readonly isPlaying = signal(false)

  // Session-only override, starts from the selected segment's own saved
  // default every time the segment changes, never written back (ADR-0051
  // decision 6).
  readonly playbackRateOverride = signal(1)

  readonly progressPercent = computed(() => {
    const seg = this.selectedSegment()
    const span = seg.end - seg.start
    if (span <= 0) return 0
    return Math.min(100, Math.max(0, ((this.currentTime() - seg.start) / span) * 100))
  })

  readonly segmentLabel = computed(() => {
    const seg = this.selectedSegment()
    return seg.label?.trim() || `${this.formatTime(seg.start)} – ${this.formatTime(seg.end)}`
  })

  private draggingTrack?: HTMLElement
  private readonly onDragMove = (event: MouseEvent): void => {
    if (this.draggingTrack) this.seekFromPointerEvent(event, this.draggingTrack)
  }
  private readonly onDragEnd = (): void => {
    this.draggingTrack = undefined
    window.removeEventListener('mousemove', this.onDragMove)
    window.removeEventListener('mouseup', this.onDragEnd)
  }

  ngOnInit(): void {
    this.selectedIndex.set(0)
    this.currentTime.set(this.segments[0].start)
    this.playbackRateOverride.set(this.segments[0].playbackRate)
    // 'youtube' origin renders no <video>/<audio> element at all (see
    // Template) — the native ready/error events this component drives off
    // of never apply to it, so there's nothing to wire up here (#398).
  }

  ngOnDestroy(): void {
    this.onDragEnd()
  }

  onMediaReady(): void {
    this.loadState.set('ready')
    this.seekTo(this.selectedSegment().start)
  }

  onMediaError(): void {
    this.loadState.set('error')
  }

  retryLoad(): void {
    this.loadState.set('loading')
    this.mediaEl?.nativeElement.load()
  }

  onNativeTimeUpdate(): void {
    const time = this.mediaEl!.nativeElement.currentTime
    const seg = this.selectedSegment()
    this.currentTime.set(Math.min(seg.end, Math.max(seg.start, time)))
    this.checkSegmentBoundary(time)
  }

  private checkSegmentBoundary(time: number): void {
    const seg = this.selectedSegment()
    if (time >= seg.end || time < seg.start) {
      // Reached the end of the segment OR drifted outside its bounds (e.g. a
      // manual scrub past the edge) — either way, count a rep and loop back.
      const reps = this.repsCompleted() + 1
      if (seg.repeatCount !== 'infinite' && reps >= seg.repeatCount) {
        this.nextSegment()
      } else {
        this.repsCompleted.set(reps)
        this.seekTo(seg.start)
      }
    }
  }

  private seekTo(seconds: number): void {
    if (this.mediaEl) this.mediaEl.nativeElement.currentTime = seconds
    this.currentTime.set(seconds)
  }

  selectSegment(index: number): void {
    const wasPlaying = this.isPlaying()
    this.selectedIndex.set(index)
    this.repsCompleted.set(0)
    const rate = this.segments[index].playbackRate
    this.playbackRateOverride.set(rate)
    this.applyPlaybackRate(rate)
    this.seekTo(this.segments[index].start)
    if (wasPlaying) this.mediaEl?.nativeElement.play()
  }

  nextSegment(): void {
    this.selectSegment((this.selectedIndex() + 1) % this.segments.length)
  }

  onRateChange(value: number | undefined): void {
    if (typeof value !== 'number') return
    this.playbackRateOverride.set(value)
    this.applyPlaybackRate(value)
  }

  private applyPlaybackRate(rate: number): void {
    if (this.mediaEl) this.mediaEl.nativeElement.playbackRate = rate
  }

  onProgressBarClick(event: MouseEvent): void {
    this.seekFromPointerEvent(event, event.currentTarget as HTMLElement)
  }

  onProgressBarDragStart(event: MouseEvent): void {
    this.draggingTrack = event.currentTarget as HTMLElement
    this.seekFromPointerEvent(event, this.draggingTrack)
    window.addEventListener('mousemove', this.onDragMove)
    window.addEventListener('mouseup', this.onDragEnd)
  }

  private seekFromPointerEvent(event: MouseEvent, track: HTMLElement): void {
    const rect = track.getBoundingClientRect()
    const fraction =
      rect.width > 0 ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0
    const seg = this.selectedSegment()
    // A manual scrub within the segment isn't a new repetition — repsCompleted stays put.
    this.seekTo(seg.start + fraction * (seg.end - seg.start))
  }

  formatTime(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  }

  filenameFrom(url: string): string {
    try {
      return new URL(url, window.location.origin).pathname.split('/').pop() || url
    } catch {
      return url
    }
  }

  start(): void {
    this.mediaEl?.nativeElement.play()
  }

  finish(): void {
    this.pause()
    this.completed.emit(null)
  }

  pause(): void {
    this.mediaEl?.nativeElement.pause()
  }

  resume(): void {
    this.start()
  }

  isPaused(): boolean {
    return !this.isPlaying()
  }
}
