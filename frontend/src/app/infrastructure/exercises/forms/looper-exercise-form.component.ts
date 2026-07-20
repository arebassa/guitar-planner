/// <reference types="youtube" />
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core'
import { FormGroup } from '@angular/forms'
import { FormsModule, ReactiveFormsModule } from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { Router, ActivatedRoute } from '@angular/router'
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { SelectButton } from 'primeng/selectbutton'
import { InputText } from 'primeng/inputtext'
import { InputNumber, type InputNumberInputEvent } from 'primeng/inputnumber'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Slider } from 'primeng/slider'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { Skeleton } from 'primeng/skeleton'
import { Tooltip } from 'primeng/tooltip'
import { MessageService } from 'primeng/api'
import {
  ValidationSummaryComponent,
  ValidationItem,
} from '../../shared/validation-summary.component'
import { DurationStepperInputComponent } from '../../shared/duration-stepper-input.component'
import { ExerciseFormBaseFieldsComponent } from './exercise-form-base-fields.component'
import { AttachmentService } from '../../../application/attachment.service'
import { BookReferenceService } from '../../../application/book-reference.service'
import { ExerciseService } from '../../../application/exercise.service'
import { LooperMediaService } from '../../../application/looper-media.service'
import type { Exercise } from '../../../domain/exercise'
import type { LooperLoopSegment, LooperMediaSource, LooperPayloadV1 } from '../../../domain/looper'
import {
  createBaseExerciseFormControls,
  extractBaseExercisePayload,
} from './exercise-form-base.utils'
import { loadYoutubeIframeApi, extractYoutubeVideoId } from '../../shared/youtube-iframe-api'

interface SelectOption {
  value: string
  labelKey: string
}

const MEDIA_ORIGIN_OPTIONS: SelectOption[] = [
  { value: 'uploaded', labelKey: 'exercise.looper.origin.uploaded' },
  { value: 'external_url', labelKey: 'exercise.looper.origin.external_url' },
  { value: 'youtube', labelKey: 'exercise.looper.origin.youtube' },
]

const MEDIA_KIND_OPTIONS: SelectOption[] = [
  { value: 'video', labelKey: 'exercise.looper.media_kind.video' },
  { value: 'audio', labelKey: 'exercise.looper.media_kind.audio' },
]

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

function defaultSegment(): LooperLoopSegment {
  return { label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }
}

@Component({
  selector: 'app-looper-exercise-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DragDropModule,
    TranslatePipe,
    Button,
    Card,
    SelectButton,
    InputText,
    InputNumber,
    ToggleSwitch,
    Slider,
    Message,
    Toast,
    Skeleton,
    Tooltip,
    ValidationSummaryComponent,
    ExerciseFormBaseFieldsComponent,
    DurationStepperInputComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        flex: 1;
        text-align: center;
        margin: 0;
        font-size: 1.1rem;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .validation-bar {
        padding: 0 24px 12px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .error-text {
        color: var(--danger-color);
        font-size: var(--text-sm);
      }
      .file-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .file-name {
        font-size: var(--text-sm);
        color: var(--text-color);
      }
      .preview-section {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 20px;
      }
      .preview-frame {
        position: relative;
        width: 100%;
        max-width: 480px;
        aspect-ratio: 16 / 9;
        margin: 0 auto;
        background: #000;
        border-radius: 4px;
        overflow: hidden;
      }
      /* ::ng-deep: for the 'youtube' origin, new YT.Player() replaces
         #previewYoutubeContainer with an <iframe> created by YouTube's own
         script, outside Angular's rendering — it never gets the
         auto-generated _ngcontent attribute view encapsulation relies on,
         so a normally-scoped rule here would silently never match it
         (confirmed: without ::ng-deep the iframe kept YouTube's raw
         640×360 default, and stretching it to a mismatched box left the
         video content shifted/cropped instead of centered). Absolutely
         positioning it to fill the aspect-ratio-locked .preview-frame
         above sidesteps the iframe's own competing 640×360 intrinsic size
         entirely, rather than fighting it via width/height/aspect-ratio. */
      ::ng-deep .preview-frame .preview-player {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .preview-player-audio {
        width: 100%;
      }
      .preview-actions {
        display: flex;
        gap: 8px;
      }
      .segment-chip-list {
        display: grid;
        justify-content: center;
        gap: 8px;
        padding: 4px;
        max-height: 420px;
        overflow-y: auto;
      }
      .segment-chip {
        position: relative;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px 16px 8px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        cursor: pointer;
        font-size: var(--text-sm);
        color: var(--text-color);
        text-align: center;
        overflow: hidden;
      }
      .segment-chip__label {
        white-space: normal;
        line-height: 1.2;
      }
      .segment-chip:hover:not(.segment-chip--selected) {
        border-color: var(--primary-color);
      }
      .segment-chip--selected {
        border: 2px solid var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
      }
      .segment-chip--add {
        color: var(--text-color-secondary);
        border-style: dashed;
      }
      .segment-chip__remove {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 10px;
        height: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: var(--text-color-secondary);
        cursor: pointer;
      }
      /* transform: scale(), not font-size, controls the icon's visual size —
         a browser's "minimum font size" accessibility setting clamps any
         font-based size (the pi-times glyph included) up to that minimum
         regardless of a smaller font-size we ask for, but a transform is
         applied after text layout and isn't subject to that clamp. */
      .segment-chip__remove i {
        transform: scale(0.55);
      }
      .segment-chip__remove:hover {
        color: var(--danger-color);
        background: var(--surface-hover);
      }
      .segment-detail-panel {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 16px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .segment-detail-panel__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .segment-detail-panel__title {
        font-size: var(--text-sm);
        font-weight: 700;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .segment-detail-panel__times {
        display: flex;
        gap: 16px;
      }
      .repeat-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .repeat-row p-inputnumber {
        width: 100px;
      }
      .rate-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .rate-row p-slider {
        flex: 1;
      }
      .rate-value {
        font-family: var(--font-mono, monospace);
        min-width: 40px;
        text-align: right;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .segment-detail-panel__times {
          flex-direction: column;
        }
        .preview-actions {
          flex-direction: column;
          align-items: stretch;
        }
        .repeat-row,
        .rate-row {
          flex-wrap: wrap;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          [ariaLabel]="'action.back' | translate"
          (onClick)="navigateBack()"
        />
        <h1>
          @if (isEditMode()) {
            {{ exercise()?.name }}
          } @else {
            {{ 'exercise.looper.new_title' | translate }}
          }
        </h1>
        @if (loading()) {
          <p-skeleton width="80px" height="36px" />
        } @else {
          <p-button
            [label]="'action.save' | translate"
            [disabled]="!canSave()"
            (onClick)="onSave()"
          />
        }
      </div>
      @if (isTouched() && !canSave()) {
        <div class="validation-bar">
          <app-validation-summary [items]="pendingValidations()" />
        </div>
      }
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="200px" styleClass="w-full" />
        <p-skeleton height="150px" styleClass="w-full" />
        <p-skeleton height="150px" styleClass="w-full" />
      </div>
    }

    @if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'exercise.load_error' | translate" />
      </div>
    }

    @if (!loading() && !loadError()) {
      <div class="page-content">
        <app-exercise-form-base-fields
          #baseFields
          [form]="form"
          [exerciseId]="exercise()?.id ?? null"
          [exerciseToFill]="exercise()"
          (touched)="isTouched.set(true)"
        />

        <!-- ── Media Source ── -->
        <p-card [header]="'exercise.looper.section_media' | translate">
          <div class="field">
            <label id="media-source-section">{{
              'exercise.looper.origin_label' | translate
            }}</label>
            <p-selectbutton
              [options]="mediaOriginOptions"
              [ngModel]="mediaOrigin()"
              [ngModelOptions]="{ standalone: true }"
              optionLabel="labelKey"
              optionValue="value"
              (onChange)="onOriginChange($event.value)"
            >
              <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
            </p-selectbutton>
          </div>

          @if (mediaOrigin() !== 'youtube') {
            <div class="field">
              <label>{{ 'exercise.looper.media_kind_label' | translate }}</label>
              <p-selectbutton
                [options]="mediaKindOptions"
                [ngModel]="mediaKind()"
                [ngModelOptions]="{ standalone: true }"
                optionLabel="labelKey"
                optionValue="value"
                (onChange)="mediaKind.set($event.value); isTouched.set(true)"
              >
                <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
              </p-selectbutton>
            </div>
          }

          @switch (mediaOrigin()) {
            @case ('uploaded') {
              <div class="field">
                <label for="looper-file">{{ 'exercise.looper.file_label' | translate }}</label>
                <div class="file-row">
                  <input
                    #fileInput
                    id="looper-file"
                    type="file"
                    [attr.accept]="mediaKind() === 'audio' ? '.mp3,.wav,.m4a' : '.mp4,.mov,.webm'"
                    (change)="onFileSelected($event)"
                  />
                  @if (fileDisplayName()) {
                    <span class="file-name">{{ fileDisplayName() }}</span>
                  }
                </div>
                @if (isTouched() && !hasMediaSource()) {
                  <p-message
                    severity="error"
                    [text]="'validation.looper.media_source_required' | translate"
                  />
                }
              </div>
            }
            @case ('external_url') {
              <div class="field">
                <label for="looper-external-url">{{
                  'exercise.looper.external_url_label' | translate
                }}</label>
                <input
                  pInputText
                  id="looper-external-url"
                  type="url"
                  style="width:100%"
                  [ngModel]="externalUrlText()"
                  [ngModelOptions]="{ standalone: true }"
                  [placeholder]="'exercise.looper.external_url_placeholder' | translate"
                  (ngModelChange)="externalUrlText.set($event); isTouched.set(true)"
                />
                @if (isTouched() && !hasMediaSource()) {
                  <span class="error-text">{{
                    'validation.looper.media_source_required' | translate
                  }}</span>
                }
              </div>
            }
            @case ('youtube') {
              <div class="field">
                <label for="youtube-url">{{
                  'exercise.looper.youtube_url_label' | translate
                }}</label>
                <input
                  pInputText
                  id="youtube-url"
                  type="url"
                  style="width:100%"
                  [ngModel]="youtubeUrlText()"
                  [ngModelOptions]="{ standalone: true }"
                  [placeholder]="'exercise.looper.youtube_url_placeholder' | translate"
                  (ngModelChange)="youtubeUrlText.set($event); isTouched.set(true)"
                  (blur)="onYoutubeUrlBlur()"
                />
                @if (youtubeUrlError()) {
                  <span class="error-text">{{
                    'validation.looper.youtube_url_invalid' | translate
                  }}</span>
                }
              </div>
            }
          }
        </p-card>

        <!-- ── Loop Segments ── -->
        <p-card [header]="'exercise.looper.section_segments' | translate">
          <!-- Media preview (ADR-0052) — 'uploaded'/'external_url' share the
               same native <video>/<audio> player; 'youtube' embeds its own
               IFrame player (extended to all 3 origins per ADR-0052 follow-up) -->
          <div class="preview-section">
            @switch (mediaOrigin()) {
              @case ('youtube') {
                @if (hasMediaSource()) {
                  <div class="preview-frame">
                    <div #previewYoutubeContainer class="preview-player"></div>
                  </div>

                  <div class="preview-actions">
                    <p-button
                      severity="secondary"
                      size="small"
                      icon="pi pi-map-marker"
                      [label]="'exercise.looper.preview.mark_start' | translate"
                      [disabled]="selectedSegment() === null"
                      (onClick)="markStartHere()"
                    />
                    <p-button
                      severity="secondary"
                      size="small"
                      icon="pi pi-map-marker"
                      [label]="'exercise.looper.preview.mark_end' | translate"
                      [disabled]="selectedSegment() === null"
                      (onClick)="markEndHere()"
                    />
                  </div>
                } @else {
                  <p-message
                    severity="info"
                    [text]="'exercise.looper.preview.empty_youtube' | translate"
                  />
                }
              }
              @default {
                @if (previewUrl(); as url) {
                  @if (mediaKind() === 'video') {
                    <div class="preview-frame">
                      <video #previewMediaEl class="preview-player" [src]="url" controls></video>
                    </div>
                  } @else {
                    <audio
                      #previewMediaEl
                      class="preview-player-audio"
                      [src]="url"
                      controls
                    ></audio>
                  }

                  <div class="preview-actions">
                    <p-button
                      severity="secondary"
                      size="small"
                      icon="pi pi-map-marker"
                      [label]="'exercise.looper.preview.mark_start' | translate"
                      [disabled]="selectedSegment() === null"
                      (onClick)="markStartHere()"
                    />
                    <p-button
                      severity="secondary"
                      size="small"
                      icon="pi pi-map-marker"
                      [label]="'exercise.looper.preview.mark_end' | translate"
                      [disabled]="selectedSegment() === null"
                      (onClick)="markEndHere()"
                    />
                  </div>
                } @else {
                  <p-message
                    severity="info"
                    [text]="
                      (mediaOrigin() === 'external_url'
                        ? 'exercise.looper.preview.empty_url'
                        : 'exercise.looper.preview.empty'
                      ) | translate
                    "
                  />
                }
              }
            }
          </div>

          <div
            #segmentChipList
            class="segment-chip-list"
            [style.grid-template-columns]="'repeat(' + chipColumns() + ', ' + chipWidthPx() + 'px)'"
            cdkDropList
            cdkDropListOrientation="mixed"
            (cdkDropListDropped)="onSegmentDropped($event)"
          >
            @for (seg of segments(); track $index; let i = $index) {
              <div
                class="segment-chip"
                cdkDrag
                [class.segment-chip--selected]="selectedSegmentIndex() === i"
                [style.width.px]="chipWidthPx()"
                role="button"
                tabindex="0"
                [attr.aria-label]="'exercise.looper.segment.select' | translate: { number: i + 1 }"
                [attr.aria-pressed]="selectedSegmentIndex() === i"
                (click)="selectSegment(i)"
                (keydown.enter)="selectSegment(i)"
                (keydown.space)="selectSegment(i); $event.preventDefault()"
              >
                <span class="segment-chip__label">
                  {{ seg.label?.trim() || formatTime(seg.start) + '–' + formatTime(seg.end) }} ·
                  {{ seg.repeatCount === 'infinite' ? '∞' : seg.repeatCount + 'x' }}
                </span>

                <button
                  type="button"
                  class="segment-chip__remove"
                  [attr.aria-label]="'exercise.looper.segment.remove' | translate"
                  [pTooltip]="'exercise.looper.segment.remove' | translate"
                  tooltipPosition="top"
                  (click)="removeSegment(i, $event)"
                >
                  <i class="pi pi-times"></i>
                </button>
              </div>
            }

            <button
              type="button"
              class="segment-chip segment-chip--add"
              [style.width.px]="chipWidthPx()"
              [attr.aria-label]="'exercise.looper.segment.add' | translate"
              (click)="addSegment()"
            >
              <i class="pi pi-plus"></i>
            </button>
          </div>

          @if (selectedSegment(); as seg) {
            <div class="segment-detail-panel">
              <div class="segment-detail-panel__header">
                <span class="segment-detail-panel__title">{{
                  'exercise.looper.segment.panel_title'
                    | translate: { number: selectedSegmentIndex()! + 1 }
                }}</span>
                <p-button
                  [text]="true"
                  severity="secondary"
                  size="small"
                  icon="pi pi-times"
                  [label]="'exercise.looper.segment.remove' | translate"
                  (onClick)="removeSegment(selectedSegmentIndex()!, $event)"
                />
              </div>

              <div class="field">
                <label for="seg-label">{{
                  'exercise.looper.segment.label_field' | translate
                }}</label>
                <input
                  pInputText
                  id="seg-label"
                  style="width:100%"
                  [ngModel]="seg.label ?? ''"
                  [ngModelOptions]="{ standalone: true }"
                  [placeholder]="'exercise.looper.segment.label_placeholder' | translate"
                  (ngModelChange)="onSegmentLabelChange($event)"
                />
              </div>

              <div class="segment-detail-panel__times">
                <div class="field">
                  <label>{{ 'exercise.looper.segment.start_field' | translate }}</label>
                  <app-duration-stepper-input
                    [seconds]="seg.start"
                    [min]="0"
                    [stepSeconds]="1"
                    [inputAriaLabel]="'exercise.looper.segment.start_field' | translate"
                    (secondsChange)="onSegmentStartChange($event)"
                  />
                </div>
                <div class="field">
                  <label>{{ 'exercise.looper.segment.end_field' | translate }}</label>
                  <app-duration-stepper-input
                    [seconds]="seg.end"
                    [min]="1"
                    [stepSeconds]="1"
                    [inputAriaLabel]="'exercise.looper.segment.end_field' | translate"
                    (secondsChange)="onSegmentEndChange($event)"
                  />
                </div>
              </div>

              <div class="field">
                <label>{{ 'exercise.looper.segment.repeat_field' | translate }}</label>
                <div class="repeat-row">
                  <p-toggleswitch
                    [ngModel]="seg.repeatCount === 'infinite'"
                    [ngModelOptions]="{ standalone: true }"
                    (ngModelChange)="onSegmentInfiniteToggle($event)"
                  />
                  <span>{{ 'exercise.looper.segment.infinite_label' | translate }}</span>
                  <p-inputnumber
                    [ngModel]="seg.repeatCount === 'infinite' ? null : seg.repeatCount"
                    [ngModelOptions]="{ standalone: true }"
                    [min]="1"
                    [disabled]="seg.repeatCount === 'infinite'"
                    (onInput)="onSegmentRepeatCountChange($event)"
                  />
                </div>
              </div>

              <div class="field">
                <label>{{ 'exercise.looper.segment.rate_field' | translate }}</label>
                <div class="rate-row">
                  <p-slider
                    [ngModel]="seg.playbackRate"
                    [ngModelOptions]="{ standalone: true }"
                    [min]="0.25"
                    [max]="2"
                    [step]="mediaOrigin() === 'youtube' ? null : 0.05"
                    (onChange)="onSegmentRateChange($event.value)"
                  />
                  <span class="rate-value">{{ seg.playbackRate }}x</span>
                </div>
              </div>
            </div>
          }

          @if (isTouched() && segments().length === 0) {
            <span class="error-text">{{ 'validation.looper.segments_required' | translate }}</span>
          }
        </p-card>
      </div>
    }
  `,
})
export class LooperExerciseFormComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() exerciseInput: Exercise | null = null

  @ViewChild('baseFields') private readonly baseFields?: ExerciseFormBaseFieldsComponent
  @ViewChild('segmentChipList') private readonly segmentChipListRef?: ElementRef<HTMLDivElement>
  @ViewChild('previewMediaEl') private readonly previewMediaEl?: ElementRef<
    HTMLVideoElement | HTMLAudioElement
  >
  // Signal-based (not @ViewChild) so the sync effect below reacts to it
  // appearing/disappearing as mediaOrigin() switches to/from 'youtube'.
  private readonly previewYoutubeContainer =
    viewChild<ElementRef<HTMLDivElement>>('previewYoutubeContainer')
  private previewYoutubePlayer?: YT.Player
  private previewYoutubeVideoId: string | null = null

  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly attachmentService = inject(AttachmentService)
  private readonly bookRefService = inject(BookReferenceService)
  private readonly looperMediaService = inject(LooperMediaService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly mediaOriginOptions = MEDIA_ORIGIN_OPTIONS
  readonly mediaKindOptions = MEDIA_KIND_OPTIONS

  readonly exercise = signal<Exercise | null>(null)
  readonly isEditMode = computed(() => this.exercise() !== null)
  readonly isTouched = signal(false)
  readonly loading = signal(false)
  readonly loadError = signal(false)

  readonly form = new FormGroup({ ...createBaseExerciseFormControls() })
  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  // ── Media Source ──
  readonly mediaOrigin = signal<'uploaded' | 'external_url' | 'youtube'>('uploaded')
  readonly mediaKind = signal<'audio' | 'video'>('video')

  private readonly stagedFile = signal<File | null>(null)
  private readonly existingFilePath = signal('')
  private readonly existingUploadedFilename = signal('')
  readonly fileDisplayName = computed(
    () => this.stagedFile()?.name || this.existingUploadedFilename() || null,
  )

  // ── Media preview (ADR-0052, extended to all 3 origins) ──
  private readonly existingUrl = signal('') // the real, backend-computed url (ADR-0051 decision 8) — previously discarded in fillFromExercise(), now kept for playback
  private readonly stagedFileBlobUrl = signal<string | null>(null) // URL.createObjectURL(stagedFile()) — see setStagedFile()
  // 'uploaded'/'external_url' share the same native <video>/<audio> element —
  // 'youtube' is handled separately below via its own IFrame player.
  readonly previewUrl = computed<string | null>(() => {
    if (this.mediaOrigin() === 'external_url') {
      return isValidHttpUrl(this.externalUrlText()) ? this.externalUrlText() : null
    }
    return this.stagedFileBlobUrl() ?? (this.existingUrl() || null)
  })

  readonly externalUrlText = signal('')
  readonly youtubeUrlText = signal('')
  readonly youtubeUrlError = signal(false)

  readonly hasMediaSource = computed(() => {
    switch (this.mediaOrigin()) {
      case 'uploaded':
        return !!this.stagedFile() || !!this.existingFilePath()
      case 'external_url':
        return isValidHttpUrl(this.externalUrlText())
      case 'youtube':
        return extractYoutubeVideoId(this.youtubeUrlText()) !== null
    }
  })

  // ── Loop Segments (same chip + shared detail panel pattern as
  // SpiderwalkDrillFormComponent, issue #391) ──
  readonly segments = signal<LooperLoopSegment[]>([])
  readonly selectedSegmentIndex = signal<number | null>(null)
  readonly selectedSegment = computed<LooperLoopSegment | null>(() => {
    const idx = this.selectedSegmentIndex()
    const list = this.segments()
    return idx !== null && idx < list.length ? list[idx] : null
  })

  readonly chipWidthPx = signal(140)
  readonly chipColumns = signal(4)

  readonly canSave = computed(() => {
    this.formValue()
    return this.form.valid && this.hasMediaSource() && this.segments().length > 0
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    this.formValue()
    if (!this.isTouched()) return []
    const items: ValidationItem[] = []
    if (!this.form.controls.name.value?.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-name' })
    if (this.form.controls.difficulty.value == null)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-difficulty' })
    if (!this.form.controls.categoryIds.value?.length)
      items.push({ key: 'validation.exercise.categories_required', fieldId: 'field-categories' })
    if (!this.hasMediaSource())
      items.push({
        key: 'validation.looper.media_source_required',
        fieldId: 'media-source-section',
      })
    if (this.youtubeUrlError())
      items.push({ key: 'validation.looper.youtube_url_invalid', fieldId: 'youtube-url' })
    if (this.segments().length === 0)
      items.push({ key: 'validation.looper.segments_required', fieldId: '' })
    return items
  })

  private chipListResizeObserver?: ResizeObserver

  constructor() {
    // Keeps the youtube preview player in sync with the origin/URL, reacting
    // both to the container div appearing/disappearing (origin switches
    // to/from 'youtube') and to the URL settling on a new valid video id
    // (edit-mode load, or the user finishing typing/pasting one). Recreating
    // per keystroke is harmless: an incomplete URL yields no videoId, which
    // just tears down any existing player until a full one lands.
    effect(() => {
      const container = this.previewYoutubeContainer()
      const videoId =
        this.mediaOrigin() === 'youtube' ? extractYoutubeVideoId(this.youtubeUrlText()) : null
      if (!container || !videoId) {
        this.destroyPreviewYoutubePlayer()
        return
      }
      if (this.previewYoutubeVideoId === videoId) return
      void this.initPreviewYoutubePlayer(container.nativeElement, videoId)
    })
  }

  ngOnInit(): void {
    if (this.exerciseInput) {
      this.exercise.set(this.exerciseInput)
      this.fillFromExercise(this.exerciseInput)
    } else {
      const id = this.route.snapshot.paramMap.get('id')
      if (id) void this.loadExercise(id)
    }
  }

  ngAfterViewInit(): void {
    this.initChipListResizeObserver()
  }

  ngOnDestroy(): void {
    this.chipListResizeObserver?.disconnect()
    if (this.stagedFileBlobUrl()) URL.revokeObjectURL(this.stagedFileBlobUrl()!)
    this.destroyPreviewYoutubePlayer()
  }

  private async initPreviewYoutubePlayer(
    container: HTMLDivElement,
    videoId: string,
  ): Promise<void> {
    this.destroyPreviewYoutubePlayer()
    this.previewYoutubeVideoId = videoId
    await loadYoutubeIframeApi()
    this.previewYoutubePlayer = new YT.Player(container, {
      videoId,
      // Native YouTube controls (unlike looper-execution's hidden-controls
      // player) — this preview has nothing to enforce, only a position to
      // find (ADR-0052 decision 3).
      playerVars: { controls: 1, modestbranding: 1, rel: 0, playsinline: 1 },
      events: {
        // seekTo() resumes playback as a side effect unless already paused
        // — right after onReady it's "cued", not paused, so without this
        // the preview would start playing itself the moment it loads.
        onReady: () => this.previewYoutubePlayer?.pauseVideo(),
      },
    })
  }

  private destroyPreviewYoutubePlayer(): void {
    this.previewYoutubePlayer?.destroy()
    this.previewYoutubePlayer = undefined
    this.previewYoutubeVideoId = null
  }

  private initChipListResizeObserver(): void {
    const el = this.segmentChipListRef?.nativeElement
    const target = el?.parentElement ?? el
    if (!target) return
    requestAnimationFrame(() => {
      this.chipListResizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width
        if (width) this.recomputeChipGrid(width)
      })
      this.chipListResizeObserver.observe(target)
      this.recomputeChipGrid(target.getBoundingClientRect().width)
    })
  }

  private recomputeChipGrid(containerWidth: number): void {
    const GAP = 8
    const PREFERRED_WIDTH = 140
    const columnsAtPreferred = Math.floor((containerWidth + GAP) / (PREFERRED_WIDTH + GAP))
    if (columnsAtPreferred >= 4) {
      this.chipWidthPx.set(PREFERRED_WIDTH)
      this.chipColumns.set(Math.floor(columnsAtPreferred / 4) * 4)
    } else {
      this.chipWidthPx.set(Math.floor((containerWidth - GAP * 3) / 4))
      this.chipColumns.set(4)
    }
  }

  private fillFromExercise(ex: Exercise): void {
    const p = ex.payload as unknown as LooperPayloadV1
    this.mediaOrigin.set(p.mediaSource.origin)
    this.mediaKind.set(p.mediaSource.mediaKind)
    if (p.mediaSource.origin === 'uploaded') {
      this.existingFilePath.set(p.mediaSource.filePath)
      this.existingUploadedFilename.set(p.mediaSource.filePath.split('/').pop() ?? '')
      this.existingUrl.set(p.mediaSource.url ?? '')
    } else if (p.mediaSource.origin === 'external_url') {
      this.externalUrlText.set(p.mediaSource.url)
    } else {
      this.youtubeUrlText.set(p.mediaSource.url)
    }
    this.segments.set([...p.segments])
    if (this.segments().length > 0) this.selectedSegmentIndex.set(0)
  }

  private async loadExercise(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      const ex = await this.exerciseService.getOne(id)
      this.exercise.set(ex)
      this.fillFromExercise(ex)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/exercises'])
  }

  onOriginChange(origin: 'uploaded' | 'external_url' | 'youtube'): void {
    this.mediaOrigin.set(origin)
    this.setStagedFile(null)
    this.existingFilePath.set('')
    this.existingUploadedFilename.set('')
    this.existingUrl.set('')
    this.externalUrlText.set('')
    this.youtubeUrlText.set('')
    this.youtubeUrlError.set(false)
    this.isTouched.set(true)
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    this.setStagedFile(file)
    this.existingFilePath.set('')
    this.existingUploadedFilename.set('')
    this.existingUrl.set('')
    this.isTouched.set(true)
  }

  // Revokes the previous staged file's Blob URL (if any) before creating a
  // new one — a staged file's blob must never leak, whether it's being
  // replaced or cleared entirely (ADR-0052).
  private setStagedFile(file: File | null): void {
    if (this.stagedFileBlobUrl()) URL.revokeObjectURL(this.stagedFileBlobUrl()!)
    this.stagedFile.set(file)
    this.stagedFileBlobUrl.set(file ? URL.createObjectURL(file) : null)
  }

  onYoutubeUrlBlur(): void {
    const value = this.youtubeUrlText()
    this.youtubeUrlError.set(!!value && extractYoutubeVideoId(value) === null)
  }

  // 'youtube' reads position via the IFrame API; 'uploaded'/'external_url'
  // read it directly off the native element — same capture buttons either way.
  private getPreviewCurrentTime(): number | null {
    if (this.mediaOrigin() === 'youtube') {
      return this.previewYoutubePlayer
        ? Math.floor(this.previewYoutubePlayer.getCurrentTime())
        : null
    }
    return this.previewMediaEl ? Math.floor(this.previewMediaEl.nativeElement.currentTime) : null
  }

  markStartHere(): void {
    const idx = this.selectedSegmentIndex()
    const time = this.getPreviewCurrentTime()
    if (idx === null || time === null) return
    this.onSegmentStartChange(time)
  }

  markEndHere(): void {
    const idx = this.selectedSegmentIndex()
    const time = this.getPreviewCurrentTime()
    if (idx === null || time === null) return
    this.onSegmentEndChange(time)
  }

  selectSegment(index: number): void {
    if (this.selectedSegmentIndex() === index) return
    this.selectedSegmentIndex.set(index)
    // Seeks the preview to the newly-selected segment's start (ADR-0052
    // decision 6) — playback then continues normally past its end, no
    // auto-loop in the form (that's looper-execution's job, not this one's).
    const start = this.segments()[index].start
    if (this.mediaOrigin() === 'youtube') {
      this.previewYoutubePlayer?.seekTo(start, true)
    } else if (this.previewMediaEl) {
      this.previewMediaEl.nativeElement.currentTime = start
    }
  }

  addSegment(): void {
    const current = this.segments()
    const last = current[current.length - 1]
    const newSegment: LooperLoopSegment = last
      ? {
          label: null,
          start: last.end,
          end: last.end + 10,
          repeatCount: last.repeatCount,
          playbackRate: last.playbackRate,
        }
      : defaultSegment()
    this.segments.set([...current, newSegment])
    this.selectedSegmentIndex.set(current.length)
    this.isTouched.set(true)
  }

  removeSegment(index: number, event: Event): void {
    event.stopPropagation()
    const wasSelected = this.selectedSegmentIndex() === index
    this.segments.set(this.segments().filter((_, i) => i !== index))

    if (wasSelected) {
      if (this.segments().length === 0) this.selectedSegmentIndex.set(null)
      else if (index < this.segments().length) this.selectedSegmentIndex.set(index)
      else this.selectedSegmentIndex.set(this.segments().length - 1)
    } else {
      const current = this.selectedSegmentIndex()
      if (current !== null && index < current) this.selectedSegmentIndex.set(current - 1)
    }

    this.isTouched.set(true)
  }

  onSegmentDropped(event: CdkDragDrop<LooperLoopSegment[]>): void {
    const selected = this.selectedSegment()
    this.segments.update((s) => {
      const copy = [...s]
      moveItemInArray(copy, event.previousIndex, event.currentIndex)
      return copy
    })
    if (selected) this.selectedSegmentIndex.set(this.segments().indexOf(selected))
    this.isTouched.set(true)
  }

  onSegmentLabelChange(value: string): void {
    const index = this.selectedSegmentIndex()
    if (index === null) return
    this.segments.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], label: value.trim() || null }
      return copy
    })
    this.isTouched.set(true)
  }

  onSegmentStartChange(seconds: number): void {
    const index = this.selectedSegmentIndex()
    if (index === null) return
    this.segments.update((s) => {
      const copy = [...s]
      const seg = copy[index]
      copy[index] = { ...seg, start: seconds, end: seconds >= seg.end ? seconds + 1 : seg.end }
      return copy
    })
    this.isTouched.set(true)
  }

  onSegmentEndChange(seconds: number): void {
    const index = this.selectedSegmentIndex()
    if (index === null) return
    const seg = this.segments()[index]
    if (seconds <= seg.start) return
    this.segments.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], end: seconds }
      return copy
    })
    this.isTouched.set(true)
  }

  onSegmentInfiniteToggle(value: boolean): void {
    const index = this.selectedSegmentIndex()
    if (index === null) return
    this.segments.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], repeatCount: value ? 'infinite' : 3 }
      return copy
    })
    this.isTouched.set(true)
  }

  onSegmentRepeatCountChange(event: InputNumberInputEvent): void {
    const index = this.selectedSegmentIndex()
    if (index === null) return
    const value = typeof event.value === 'number' ? Math.max(1, Math.round(event.value)) : 1
    this.segments.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], repeatCount: value }
      return copy
    })
    this.isTouched.set(true)
  }

  onSegmentRateChange(value: number | undefined): void {
    if (typeof value !== 'number') return
    const index = this.selectedSegmentIndex()
    if (index === null) return
    this.segments.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], playbackRate: value }
      return copy
    })
    this.isTouched.set(true)
  }

  formatTime(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  }

  private buildMediaSource(): LooperMediaSource {
    switch (this.mediaOrigin()) {
      case 'external_url':
        return { origin: 'external_url', mediaKind: this.mediaKind(), url: this.externalUrlText() }
      case 'youtube':
        return { origin: 'youtube', mediaKind: 'video', url: this.youtubeUrlText() }
      case 'uploaded':
        return {
          origin: 'uploaded',
          mediaKind: this.mediaKind(),
          filePath: this.existingFilePath(),
        }
    }
  }

  async onSave(): Promise<void> {
    this.isTouched.set(true)
    if (!this.canSave()) return

    const base = extractBaseExercisePayload(this.form)

    try {
      if (this.isEditMode()) {
        const exerciseId = this.exercise()!.id
        let mediaSource = this.buildMediaSource()
        if (this.mediaOrigin() === 'uploaded' && this.stagedFile()) {
          const uploaded = await this.looperMediaService.upload(
            exerciseId,
            this.mediaKind(),
            this.stagedFile()!,
          )
          mediaSource = {
            origin: 'uploaded',
            mediaKind: this.mediaKind(),
            filePath: uploaded.filePath,
          }
        }
        await this.exerciseService.update(exerciseId, {
          ...base,
          type: 'looper' as const,
          payload: { version: 1, mediaSource, segments: this.segments() },
        })
      } else {
        const initialMediaSource: LooperMediaSource =
          this.mediaOrigin() === 'uploaded'
            ? { origin: 'uploaded', mediaKind: this.mediaKind(), filePath: '' }
            : this.buildMediaSource()
        const created = await this.exerciseService.create({
          ...base,
          type: 'looper' as const,
          payload: { version: 1, mediaSource: initialMediaSource, segments: this.segments() },
        })

        if (this.mediaOrigin() === 'uploaded') {
          const uploaded = await this.looperMediaService.upload(
            created.id,
            this.mediaKind(),
            this.stagedFile()!,
          )
          await this.exerciseService.update(created.id, {
            payload: {
              version: 1,
              mediaSource: {
                origin: 'uploaded',
                mediaKind: this.mediaKind(),
                filePath: uploaded.filePath,
              },
              segments: this.segments(),
            },
          })
        }

        const staged = this.baseFields?.getStagedFiles() ?? []
        for (const file of staged) {
          await this.attachmentService.upload(created.id, file)
        }
        for (const ref of this.baseFields?.getBufferedBookRefs() ?? []) {
          await this.bookRefService.create(created.id, ref)
        }
      }
      void this.router.navigate(['/exercises'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise.save_error'),
      })
    }
  }
}
