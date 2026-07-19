import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { FormsModule } from '@angular/forms'
import { toSignal } from '@angular/core/rxjs-interop'
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber, type InputNumberInputEvent } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { SelectButton } from 'primeng/selectbutton'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Message } from 'primeng/message'
import { ProgressSpinner } from 'primeng/progressspinner'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import {
  ALPHATAB_WORKER_SCRIPT,
  ALPHATAB_WORKLET_SCRIPT,
  ALPHATAB_FONT_DIRECTORY,
  ALPHATAB_SOUNDFONT,
} from '../shared/alphatab-assets'
import { buildSpiderwalkScore } from '../shared/spiderwalk-score-builder'
import {
  EXECUTION_TECHNIQUES,
  type SpiderwalkDrill,
  type SpiderwalkStep,
  type ExecutionTechnique,
} from '../../domain/spiderwalk-drill'

export interface SpiderwalkDrillFormValue {
  name: string
  steps: SpiderwalkStep[]
}

const PREVIEW_TEMPO = 60

// Mirrors each p-inputnumber's [min]/[max] and the backend's validateSteps()
// (spiderwalk-drill.entity.ts). PrimeNG only visually clamps an out-of-range
// typed value back on blur — it doesn't re-fire (onInput) for that
// correction — so onStepFieldChange must clamp itself before writing into
// the steps signal, or an out-of-range value (e.g. typing "99" into Traste)
// stays committed to the app's actual state for as long as the field hasn't
// been blurred (e.g. a save triggered by clicking Guardar directly).
const STEP_FIELD_BOUNDS: Record<'finger' | 'fret' | 'string', readonly [number, number]> = {
  finger: [1, 4],
  fret: [0, 22],
  string: [1, 6],
}
const PREVIEW_DEBOUNCE_MS = 300

@Component({
  selector: 'app-spiderwalk-drill-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DragDropModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    SelectButton,
    Button,
    Tooltip,
    Message,
    ProgressSpinner,
    ValidationSummaryComponent,
  ],
  styles: [
    `
      .spiderwalk-drill-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
        /* The page itself is contentWidth="fluid" (no cap from the shell) —
           needed so the AlphaTab preview has real room to render. Capping
           the form here instead keeps the step cards at their intended
           300px and narrows the whole page around them, rather than
           stretching the cards to fill a full-width viewport. */
        max-width: 1320px;
        width: 100%;
        margin: 0 auto;
      }
      .form-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .form-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .error-text {
        color: var(--danger-color);
        font-size: var(--text-sm);
        margin-top: 2px;
      }
      .help-text {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
        font-style: italic;
      }
      .section-title {
        font-size: var(--text-lg);
        font-weight: 700;
        color: var(--text-color);
        margin: 0 0 12px;
      }
      .section-card {
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
      }
      .steps-section {
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      .steps-editor {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .step-chip-list {
        display: grid;
        /* grid-template-columns is set inline from chipColumns()/chipWidthPx()
           (recomputeChipGrid()) — CSS Grid with an explicit column count,
           rather than flex-wrap, so the browser never fits more than
           chipColumns() chips in a row regardless of leftover space:
           flex-wrap would pack as many as fit at a given width, which could
           produce a column count that isn't a multiple of 4. */
        justify-content: center;
        gap: 8px;
        padding: 4px;
        max-height: 420px;
        overflow-y: auto;
      }
      .step-chip {
        position: relative;
        /* Without this, the inline width set from chipWidthPx() only sizes
           the content box — padding and border added on top made the chip's
           real footprint wider than its own grid track, overlapping the
           next column and clipping/garbling text at narrow (shrunk) widths. */
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px 16px 8px 10px; /* right padding clears .step-chip__remove */
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        cursor: pointer;
        font-size: var(--text-sm);
        color: var(--text-color);
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .step-chip:hover:not(.step-chip--selected) {
        border-color: var(--primary-color);
      }
      .step-chip--selected {
        border: 2px solid var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
      }
      .step-chip--add {
        color: var(--text-color-secondary);
        border-style: dashed;
      }
      .step-chip--add:hover {
        color: var(--primary-color);
        border-color: var(--primary-color);
      }
      .step-chip__remove {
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
      .step-chip__remove i {
        transform: scale(0.55);
      }
      .step-chip__remove:hover {
        color: var(--danger-color);
        background: var(--surface-hover);
      }
      .step-detail-panel {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
        /* Hugs its own content (the fields row) instead of stretching to
           the section's full width — align-items: flex-start is required
           for width: fit-content to work, since flex's default
           align-items: stretch would force the panel back to its
           container's width regardless. */
        width: fit-content;
        margin-top: 16px;
        padding: 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .step-detail-panel__title {
        font-size: var(--text-sm);
        font-weight: 700;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .step-detail-panel__fields {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 16px;
      }
      .step-detail-panel__field {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .step-detail-panel__field--technique {
        flex: 1;
        min-width: 160px;
        max-width: 190px;
      }
      .step-field-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .step-input {
        width: 70px;
      }
      .step-input--narrow {
        width: 60px;
      }
      /* PrimeNG's inner input (.p-inputnumber-input) has no type attribute
         (it's driven by inputmode, not type="number"), so the app's global
         input[type='number'] { width: 100% } rule never matches it — it
         fell back to the browser's unconstrained intrinsic width (~286px)
         and overflowed straight out of the narrow/fret wrapper instead of
         shrinking to fit it, making finger/traste/cuerda visually overlap.
         ::ng-deep pierces into PrimeNG's internal markup (see CLAUDE.md
         convention: ::ng-deep, not :deep()) to size it explicitly instead.
         min-width: 0 is required because it's a flex item — flex items
         default to min-width: auto and refuse to shrink below their own
         content's intrinsic size otherwise.

         The input spans the wrapper's FULL width — .p-inputnumber-button-group
         is NOT laid out beside it; it's positioned absolute (top: 1px,
         right: 1px), a 2.5rem/40px overlay on top of the input's own right
         edge. So the input's own right padding must be large enough to
         clear that 40px overlay, and text-align must NOT be center
         (centering across the full width — including the part hidden under
         the buttons — pushes the digit to the right, under/against the
         buttons, leaving a misleadingly large gap on the true left edge
         instead of a small one). Left-aligned with a small left padding and
         a right padding sized to clear the button overlay instead. */
      ::ng-deep .step-detail-panel .p-inputnumber-input {
        width: 100%;
        min-width: 0;
        height: 40px;
        box-sizing: border-box;
        padding: 6px 30px 6px 8px !important;
        text-align: left;
      }
      /* Matches the 40px height above — without it, PrimeNG's default
         control heights differ (the stacked-button inputnumber renders
         shorter than a select), so Dedo/Traste/Cuerda's labels sat lower
         than Técnica's despite align-items: flex-end aligning the row by
         its bottom edge, not its top. */
      ::ng-deep .step-detail-panel .p-select {
        height: 40px;
      }
      .step-technique-select {
        width: 100%;
      }
      .preview-panel {
        display: flex;
        flex-direction: column;
        gap: 12px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        padding: 16px;
      }
      .preview-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .preview-toolbar-actions {
        display: flex;
        gap: 4px;
      }
      .preview-container-wrap {
        position: relative;
        min-height: 200px;
        /* Centers .preview-container once its own width is set (in JS, via
           sizePreviewContainerToContent()) to match the pattern's real
           rendered width, instead of leaving it pinned to the left of a
           much wider box. */
        display: flex;
        justify-content: center;
      }
      .preview-container {
        /* Starts at 100% (fills the wrap) before the first render; JS then
           narrows it to the pattern's real width every time AlphaTab
           finishes rendering, capped to the space actually available. */
        width: 100%;
        min-height: 200px;
        overflow-x: auto;
        background: #fff;
        border-radius: 4px;
      }
      .preview-container--hidden {
        visibility: hidden;
      }
      .preview-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
      .preview-overlay-message {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 8px;
        padding-top: 16px;
        border-top: 1px solid var(--surface-border);
      }
      @media (max-width: 767px) {
        .form-actions {
          flex-direction: column-reverse;
          align-items: stretch;
        }
        .step-detail-panel__fields {
          flex-direction: column;
          align-items: stretch;
        }
        .step-detail-panel__field--technique {
          min-width: 0;
        }
      }
    `,
  ],
  template: `
    <div class="spiderwalk-drill-form" [formGroup]="form">
      <!-- Nombre -->
      <div class="section-card">
        <h2 class="section-title">{{ 'library.spiderwalk_drill.section.name' | translate }}</h2>
        <div class="form-field">
          <label class="form-label" for="drill-name">{{
            'library.spiderwalk_drill.field.name' | translate
          }}</label>
          <input
            pInputText
            id="drill-name"
            formControlName="name"
            style="width:100%"
            [placeholder]="'library.spiderwalk_drill.field.name_placeholder' | translate"
            (blur)="isTouched.set(true)"
          />
          @if (isTouched() && form.controls.name.invalid) {
            <span class="error-text">{{
              'validation.spiderwalk_drill.name_required' | translate
            }}</span>
          }
        </div>
      </div>

      <!-- Steps + Preview -->
      <div class="section-card">
        <h2 class="section-title">{{ 'library.spiderwalk_drill.section.steps' | translate }}</h2>

        <div class="steps-section">
          <!-- Preview AlphaTab (full width, above the step editor) -->
          <div class="preview-panel">
            <div class="preview-toolbar">
              <p-selectbutton
                [options]="displayModeOptions"
                optionLabel="label"
                optionValue="value"
                [ngModel]="displayMode()"
                [ngModelOptions]="{ standalone: true }"
                [allowEmpty]="false"
                (onChange)="setDisplayMode($event.value)"
              >
                <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
              </p-selectbutton>

              <div class="preview-toolbar-actions">
                <p-button
                  [text]="true"
                  size="small"
                  [icon]="isPlaying() ? 'pi pi-pause' : 'pi pi-play'"
                  [ariaLabel]="
                    (isPlaying()
                      ? 'library.spiderwalk_drill.preview.pause'
                      : 'library.spiderwalk_drill.preview.play'
                    ) | translate
                  "
                  [pTooltip]="
                    (isPlaying()
                      ? 'library.spiderwalk_drill.preview.pause'
                      : 'library.spiderwalk_drill.preview.play'
                    ) | translate
                  "
                  tooltipPosition="top"
                  [disabled]="steps().length === 0"
                  (onClick)="togglePlayPause()"
                />
                <p-button
                  [text]="true"
                  size="small"
                  [icon]="isMuted() ? 'pi pi-volume-off' : 'pi pi-volume-up'"
                  [ariaLabel]="
                    (isMuted()
                      ? 'library.spiderwalk_drill.preview.unmute'
                      : 'library.spiderwalk_drill.preview.mute'
                    ) | translate
                  "
                  [pTooltip]="
                    (isMuted()
                      ? 'library.spiderwalk_drill.preview.unmute'
                      : 'library.spiderwalk_drill.preview.mute'
                    ) | translate
                  "
                  tooltipPosition="top"
                  (onClick)="toggleMute()"
                />
              </div>
            </div>

            <div class="preview-container-wrap">
              @if (steps().length === 0) {
                <p-message severity="info" styleClass="preview-overlay-message">
                  {{ 'library.spiderwalk_drill.preview.empty' | translate }}
                </p-message>
              } @else if (previewError()) {
                <p-message severity="error" styleClass="preview-overlay-message">
                  {{ 'library.spiderwalk_drill.preview.error' | translate }}
                </p-message>
              } @else if (previewLoading()) {
                <p-progressspinner [strokeWidth]="'3'" styleClass="preview-spinner" />
              }
              <!-- Always present, even while empty/error/loading, so the
                   #previewContainer ViewChild is available for AlphaTab to
                   attach to as soon as ngOnInit runs — it must never be
                   structurally removed by an @if/@else swap. -->
              <div
                #previewContainer
                class="preview-container"
                [class.preview-container--hidden]="steps().length === 0 || previewError()"
              ></div>
            </div>
          </div>

          <!-- Editor de steps -->
          <div class="steps-editor">
            @if (steps().length === 0) {
              <p class="help-text">{{ 'library.spiderwalk_drill.field.no_steps' | translate }}</p>
            }

            <div
              #chipListContainer
              class="step-chip-list"
              [style.grid-template-columns]="
                'repeat(' + chipColumns() + ', ' + chipWidthPx() + 'px)'
              "
              cdkDropList
              cdkDropListOrientation="mixed"
              (cdkDropListDropped)="onStepDropped($event)"
            >
              @for (step of steps(); track $index; let i = $index) {
                <div
                  class="step-chip"
                  cdkDrag
                  [cdkDragDisabled]="readOnly"
                  [class.step-chip--selected]="selectedStepIndex() === i"
                  [style.width.px]="chipWidthPx()"
                  role="button"
                  tabindex="0"
                  [attr.aria-label]="
                    'library.spiderwalk_drill.step.select' | translate: { number: i + 1 }
                  "
                  [attr.aria-pressed]="selectedStepIndex() === i"
                  (click)="selectStep(i)"
                  (keydown.enter)="selectStep(i)"
                  (keydown.space)="selectStep(i); $event.preventDefault()"
                >
                  <span class="step-chip__label" [style.font-size.px]="chipFontSizePx()">
                    {{ 'library.spiderwalk_drill.step.abbr_finger' | translate }}: {{ step.finger }}
                    {{ 'library.spiderwalk_drill.step.abbr_fret' | translate }}: {{ step.fret }}
                    {{ 'library.spiderwalk_drill.step.abbr_string' | translate }}: {{ step.string }}
                    {{ 'library.spiderwalk_drill.step.abbr_technique' | translate }}:
                    {{ 'library.spiderwalk_drill.technique_abbr.' + step.technique | translate }}
                  </span>

                  @if (!readOnly) {
                    <button
                      type="button"
                      class="step-chip__remove"
                      [attr.aria-label]="'library.spiderwalk_drill.step.remove' | translate"
                      [pTooltip]="'library.spiderwalk_drill.step.remove' | translate"
                      tooltipPosition="top"
                      (click)="removeStep(i, $event)"
                    >
                      <i class="pi pi-times"></i>
                    </button>
                  }
                </div>
              }

              @if (!readOnly) {
                <button
                  type="button"
                  class="step-chip step-chip--add"
                  [style.width.px]="chipWidthPx()"
                  [attr.aria-label]="'library.spiderwalk_drill.step.add' | translate"
                  (click)="addStep()"
                >
                  <i class="pi pi-plus"></i>
                </button>
              }
            </div>

            @if (selectedStep(); as step) {
              <div class="step-detail-panel">
                <span class="step-detail-panel__title">{{
                  'library.spiderwalk_drill.step.panel_title'
                    | translate: { number: selectedStepIndex()! + 1 }
                }}</span>

                <div class="step-detail-panel__fields">
                  <div class="step-detail-panel__field">
                    <label class="step-field-label" for="step-finger">{{
                      'library.spiderwalk_drill.step.finger' | translate
                    }}</label>
                    <p-inputnumber
                      id="step-finger"
                      [ngModel]="step.finger"
                      [ngModelOptions]="{ standalone: true }"
                      [min]="1"
                      [max]="4"
                      [showButtons]="true"
                      buttonLayout="stacked"
                      [step]="1"
                      styleClass="step-input--narrow"
                      [disabled]="readOnly"
                      (onInput)="onSelectedStepFieldChange('finger', $event)"
                    />
                  </div>

                  <div class="step-detail-panel__field">
                    <label class="step-field-label" for="step-fret">{{
                      'library.spiderwalk_drill.step.fret' | translate
                    }}</label>
                    <p-inputnumber
                      id="step-fret"
                      [ngModel]="step.fret"
                      [ngModelOptions]="{ standalone: true }"
                      [min]="0"
                      [max]="22"
                      [showButtons]="true"
                      buttonLayout="stacked"
                      [step]="1"
                      styleClass="step-input"
                      [disabled]="readOnly"
                      (onInput)="onSelectedStepFieldChange('fret', $event)"
                    />
                  </div>

                  <div class="step-detail-panel__field">
                    <label class="step-field-label" for="step-string">{{
                      'library.spiderwalk_drill.step.string' | translate
                    }}</label>
                    <p-inputnumber
                      id="step-string"
                      [ngModel]="step.string"
                      [ngModelOptions]="{ standalone: true }"
                      [min]="1"
                      [max]="6"
                      [showButtons]="true"
                      buttonLayout="stacked"
                      [step]="1"
                      styleClass="step-input--narrow"
                      [disabled]="readOnly"
                      (onInput)="onSelectedStepFieldChange('string', $event)"
                    />
                  </div>

                  <div class="step-detail-panel__field step-detail-panel__field--technique">
                    <label class="step-field-label" for="step-technique">{{
                      'library.spiderwalk_drill.step.technique' | translate
                    }}</label>
                    <p-select
                      id="step-technique"
                      [options]="techniqueOptions"
                      optionLabel="label"
                      optionValue="value"
                      [ngModel]="step.technique"
                      [ngModelOptions]="{ standalone: true }"
                      styleClass="step-technique-select"
                      [disabled]="readOnly"
                      (onChange)="onSelectedStepTechniqueChange($event.value)"
                    >
                      <ng-template #selectedItem let-opt>{{ opt.label | translate }}</ng-template>
                      <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
                    </p-select>
                  </div>

                  @if (!readOnly) {
                    <p-button
                      [text]="true"
                      severity="danger"
                      icon="pi pi-trash"
                      [ariaLabel]="'library.spiderwalk_drill.step.remove' | translate"
                      [pTooltip]="'library.spiderwalk_drill.step.remove' | translate"
                      tooltipPosition="top"
                      (onClick)="removeStep(selectedStepIndex()!, $event)"
                    />
                  }
                </div>
              </div>
            }

            @if (isTouched() && steps().length === 0) {
              <span class="error-text">{{
                'validation.spiderwalk_drill.steps_required' | translate
              }}</span>
            }
          </div>
        </div>
      </div>

      <app-validation-summary
        [items]="pendingValidations()"
        [visible]="isTouched() && !canSave()"
      />

      @if (!readOnly) {
        <div class="form-actions">
          <p-button
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="cancelled.emit()"
          />
          <span [pTooltip]="firstValidationMsg()" tooltipPosition="top">
            <p-button
              [label]="'action.save' | translate"
              [loading]="saving"
              [disabled]="!canSave()"
              (onClick)="onSave()"
            />
          </span>
        </div>
      }
    </div>
  `,
})
export class SpiderwalkDrillFormComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() initialValue: SpiderwalkDrill | null = null
  @Input() saving = false
  @Input() readOnly = false
  @Output() formSaved = new EventEmitter<SpiderwalkDrillFormValue>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild('previewContainer') private previewContainer?: ElementRef<HTMLDivElement>
  @ViewChild('chipListContainer') private chipListContainer?: ElementRef<HTMLDivElement>

  private readonly t = inject(TranslateService)

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(1)],
    }),
  })

  // Reactive forms' own valid/value getters are plain properties, not
  // signals — reading them directly inside a computed() never registers a
  // dependency, so typing into the name field never invalidated
  // pendingValidations/canSave's cache (they only recompute when a real
  // signal, like steps, changes). Wrapping valueChanges in toSignal() gives
  // computed() something to actually track (same pattern as
  // sweep-drill-form.component.ts).
  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  })

  readonly steps = signal<SpiderwalkStep[]>([])

  // Index into steps() of the step currently shown in the detail panel.
  // null only when steps().length === 0 (nothing to select).
  readonly selectedStepIndex = signal<number | null>(null)

  readonly selectedStep = computed<SpiderwalkStep | null>(() => {
    const idx = this.selectedStepIndex()
    const list = this.steps()
    return idx !== null && idx < list.length ? list[idx] : null
  })

  readonly isTouched = signal(false)

  readonly displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
  readonly isPlaying = signal(false)
  readonly isMuted = signal(false)
  readonly previewLoading = signal(true)
  readonly previewError = signal(false)

  // Chip grid sizing — recalculated by chipListResizeObserver (see
  // initChipListResizeObserver/recomputeChipGrid). Always a multiple of 4,
  // minimum 4 — see specs/ui/spiderwalk-drill-form.spec.md.
  readonly chipWidthPx = signal(140)
  readonly chipColumns = signal(4)

  // The chip label ("D: 1 Tr: 1 C: 6 Tc: H") needs close to the full 140px
  // preferred chip width to render without clipping at the default 13px
  // font-size — shrinking the chip's width alone (without also shrinking
  // its font) left the label wider than its box. Scaling font-size down
  // proportionally with chipWidthPx keeps it fitting at any computed width.
  readonly chipFontSizePx = computed(() => {
    const width = this.chipWidthPx()
    if (width >= 140) return 13
    // Padding stays a fixed 30px regardless of chip width (the remove
    // button's overlay needs the same absolute clearance either way), so it
    // eats a bigger proportion of a narrower chip — scaling font-size by
    // width alone still clipped the last character; the extra 0.85 factor
    // leaves enough margin for that fixed padding cost.
    return Math.max(8, Math.round((width / 140) * 13 * 0.85))
  })

  // `label` holds the raw i18n KEY, not a pre-translated string — the
  // template applies `| translate` reactively via #item/#selectedItem
  // (same convention as success-criterion-field.component.ts and
  // strumming-pattern-form.component.ts's generation-mode selectbutton).
  // Precomputing the label with `this.t.instant(...)` here ran once, at
  // field-initialization time — before the translations file (loaded async
  // over HTTP) had necessarily arrived, especially on a hard refresh with an
  // empty cache. Once initialized to the untranslated fallback (the raw
  // key), these plain arrays never updated, permanently showing keys like
  // "library.spiderwalk_drill.display.tab" instead of "Tablatura".
  readonly techniqueOptions = EXECUTION_TECHNIQUES.map((value) => ({
    value,
    label: `library.spiderwalk_drill.technique.${value}`,
  }))

  readonly displayModeOptions = [
    { value: 'tab', label: 'library.spiderwalk_drill.display.tab' },
    { value: 'score', label: 'library.spiderwalk_drill.display.score' },
    { value: 'scoretab', label: 'library.spiderwalk_drill.display.scoretab' },
  ]

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    this.formValue()
    if (!this.isTouched()) return []
    const items: ValidationItem[] = []
    if (!this.form.controls.name.value?.trim())
      items.push({ key: 'validation.spiderwalk_drill.name_required', fieldId: 'drill-name' })
    if (this.steps().length === 0)
      items.push({ key: 'validation.spiderwalk_drill.steps_required', fieldId: '' })
    return items
  })

  // `formValue()` and `steps()` (both signals) must be read unconditionally,
  // before combining with `form.valid` (a plain, non-signal getter) — if
  // `form.valid` were read first via `&&` and happened to be false on the
  // very first evaluation (e.g. an empty form), the short-circuit would
  // skip calling them entirely, so they'd never be registered as tracked
  // dependencies and this computed would cache `false` forever, never
  // re-evaluating even after the name is filled in or steps are added.
  readonly canSave = computed(() => {
    this.formValue()
    const hasSteps = this.steps().length > 0
    return this.form.valid && hasSteps
  })

  private renderDebounceRef: ReturnType<typeof setTimeout> | null = null
  private api?: import('@coderline/alphatab').AlphaTabApi
  private alphaTabModule?: typeof import('@coderline/alphatab')
  private previewResizeObserver?: ResizeObserver
  private chipListResizeObserver?: ResizeObserver

  firstValidationMsg(): string | undefined {
    const key = this.pendingValidations()[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  ngOnInit(): void {
    if (this.initialValue) {
      this.form.patchValue({ name: this.initialValue.name })
      this.steps.set([...this.initialValue.steps])
      if (this.steps().length > 0) this.selectedStepIndex.set(0)
    }
    if (this.readOnly) this.form.disable({ emitEvent: false })
    void this.initAlphaTab()
  }

  // @ViewChild references aren't populated until the view has initialized —
  // calling this from ngOnInit found chipListContainer always undefined,
  // silently skipping the ResizeObserver setup and leaving chipWidthPx/
  // chipColumns stuck at their hardcoded defaults (140/4) forever.
  ngAfterViewInit(): void {
    // TEMP DIAGNOSTIC: disabled to test whether this ResizeObserver is
    // interfering with AlphaTab's own rendering in Safari.
    // this.initChipListResizeObserver()
  }

  ngOnDestroy(): void {
    if (this.renderDebounceRef) clearTimeout(this.renderDebounceRef)
    this.previewResizeObserver?.disconnect()
    this.chipListResizeObserver?.disconnect()
    this.api?.destroy()
  }

  // Container width is measured from the chip list's own parent (the
  // .steps-editor wrap), not the chip list itself — the chip list's width is
  // what we're computing here, so measuring it directly would be circular.
  private initChipListResizeObserver(): void {
    const el = this.chipListContainer?.nativeElement
    const target = el?.parentElement ?? el
    if (!target) return
    // Deferred past the current paint (requestAnimationFrame), not run
    // synchronously at ngAfterViewInit — this fires right as initAlphaTab()
    // is starting its own async setup (AlphaTabApi with useWorkers: true,
    // which loads/registers the Bravura notation font inside a Web Worker).
    // A forced synchronous layout read this early was found to disrupt that
    // worker's font registration specifically in Safari (clef/time
    // signature/noteheads silently missing on the very first render),
    // even though it never reproduced in Chromium or Playwright's WebKit.
    requestAnimationFrame(() => {
      this.chipListResizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width
        if (width) this.recomputeChipGrid(width)
      })
      this.chipListResizeObserver.observe(target)
      this.recomputeChipGrid(target.getBoundingClientRect().width)
    })
  }

  // Pure sizing logic — CSS Grid (not flex-wrap) renders exactly
  // chipColumns() chips per row regardless of leftover space, so the "always
  // a multiple of 4" rule holds even when chips don't fill the row.
  private recomputeChipGrid(containerWidth: number): void {
    const GAP = 8
    const PREFERRED_WIDTH = 140
    const columnsAtPreferred = Math.floor((containerWidth + GAP) / (PREFERRED_WIDTH + GAP))
    if (columnsAtPreferred >= 4) {
      this.chipWidthPx.set(PREFERRED_WIDTH)
      this.chipColumns.set(Math.floor(columnsAtPreferred / 4) * 4)
    } else {
      // Even 4 don't fit at the preferred width — shrink the chip instead of
      // going below 4 columns or introducing horizontal scroll.
      this.chipWidthPx.set(Math.floor((containerWidth - GAP * 3) / 4))
      this.chipColumns.set(4)
    }
  }

  private async initAlphaTab(): Promise<void> {
    try {
      const alphaTab = await import('@coderline/alphatab')
      this.alphaTabModule = alphaTab

      alphaTab.Environment.initializeMain(
        (_settings, nameHint) =>
          new Worker(ALPHATAB_WORKER_SCRIPT, { type: 'module', name: nameHint }),
        (context) => context.audioWorklet.addModule(ALPHATAB_WORKLET_SCRIPT),
      )

      const api = new alphaTab.AlphaTabApi(this.previewContainer!.nativeElement, {
        core: { fontDirectory: ALPHATAB_FONT_DIRECTORY, useWorkers: true },
        player: {
          playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
          soundFont: ALPHATAB_SOUNDFONT,
          outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
        },
        display: {
          staveProfile: alphaTab.StaveProfile.Tab,
          // One continuous line, never wrapping onto multiple systems — a
          // spiderwalk pattern should read left-to-right as a single
          // sequence. LayoutMode.Page (the default) wraps each bar onto its
          // own line whenever the container isn't wide enough to fit two
          // side by side, which looked broken for a narrow preview.
          // renderFinished below measures the real rendered width and sizes
          // .previewContainer to match, so the wrap's flexbox can center it
          // — Horizontal never stretches/justifies bars to fill a given
          // width on its own.
          layoutMode: alphaTab.LayoutMode.Horizontal,
        },
        // Minimize used space (issue #388 follow-up): a spiderwalk pattern
        // is a short finger drill, not a full song — the tuning header and
        // the tempo marking are noise here, not useful information.
        notation: {
          elements: new Map([
            [alphaTab.NotationElement.GuitarTuning, false],
            [alphaTab.NotationElement.EffectTempo, false],
          ]),
        },
      })
      this.api = api
      api.error.on(() => this.previewError.set(true))
      api.renderFinished.on(() => {
        this.previewLoading.set(false)
        this.sizePreviewContainerToContent()
      })
      api.playerStateChanged.on((e) => {
        this.isPlaying.set(e.state === alphaTab.synth.PlayerState.Playing)
      })

      // renderFinished only fires on an actual score re-render — a plain
      // viewport/container resize (no step change) never triggers one, so
      // without this the container's cached inline width would go stale
      // and either overflow past a newly-narrower wrap or under-use a
      // newly-wider one.
      const wrap = this.previewContainer!.nativeElement.parentElement
      if (wrap) {
        this.previewResizeObserver = new ResizeObserver(() => this.sizePreviewContainerToContent())
        this.previewResizeObserver.observe(wrap)
      }

      if (this.steps().length > 0) this.renderPreview()
    } catch {
      this.previewError.set(true)
    }
  }

  private renderPreview(): void {
    if (!this.api || !this.alphaTabModule) return
    if (this.steps().length === 0) return
    this.previewLoading.set(true)
    const { score } = buildSpiderwalkScore(this.steps(), PREVIEW_TEMPO, this.alphaTabModule)
    this.api.renderScore(score, [0])
  }

  // LayoutMode.Horizontal never stretches/justifies bars to fill a given
  // width — it renders `.at-surface` at exactly the pattern's real width
  // (available as a plain inline style, set by AlphaTab itself). Sizing
  // `.preview-container` to match that real width (instead of a CSS-only
  // `width: fit-content`, which doesn't reliably measure AlphaTab's
  // absolutely-positioned internal layers) lets the wrap's flexbox center a
  // correctly-sized box — capped to the space actually available so a very
  // long pattern fills the width and scrolls normally, rather than
  // centering an oversized box with confusing overflow on both sides.
  private sizePreviewContainerToContent(): void {
    // renderFinished can fire before AlphaTab's own layout pass has fully
    // settled .at-surface's inline width to its real, final value (it can
    // still measure as the container's own full width at that instant) —
    // double rAF pushes the read to after the browser's next layout/paint,
    // once the DOM AlphaTab just wrote has actually stabilized.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = this.previewContainer?.nativeElement
        if (!container) return
        const surface = container.querySelector<HTMLElement>('.at-surface')
        if (!surface) return
        const contentWidth = surface.getBoundingClientRect().width
        if (contentWidth <= 0) return
        const availableWidth = container.parentElement?.clientWidth ?? contentWidth
        container.style.width = `${Math.min(contentWidth, availableWidth)}px`
      })
    })
  }

  private scheduleRenderPreview(): void {
    if (this.renderDebounceRef) clearTimeout(this.renderDebounceRef)
    this.renderDebounceRef = setTimeout(() => this.renderPreview(), PREVIEW_DEBOUNCE_MS)
  }

  selectStep(index: number): void {
    if (this.selectedStepIndex() === index) return
    this.selectedStepIndex.set(index)
  }

  addStep(): void {
    if (this.readOnly) return
    const current = this.steps()
    const last = current[current.length - 1]
    // Technique has no drill-level default to fall back to (ADR-0050) — a
    // new step copies the previous step's explicit technique, same as it
    // already does for finger/fret/string.
    const newStep: SpiderwalkStep = last
      ? {
          finger: (last.finger % 4) + 1,
          fret: Math.min(last.fret + 1, STEP_FIELD_BOUNDS.fret[1]),
          string: last.string,
          technique: last.technique,
        }
      : { finger: 1, fret: 1, string: 6, technique: 'free_picking' }
    this.steps.set([...current, newStep])
    this.selectedStepIndex.set(current.length)
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  removeStep(index: number, event: Event): void {
    event.stopPropagation()
    if (this.readOnly) return
    const wasSelected = this.selectedStepIndex() === index
    this.steps.set(this.steps().filter((_, i) => i !== index))

    if (wasSelected) {
      if (this.steps().length === 0) this.selectedStepIndex.set(null)
      else if (index < this.steps().length) this.selectedStepIndex.set(index)
      else this.selectedStepIndex.set(this.steps().length - 1)
    } else {
      const current = this.selectedStepIndex()
      if (current !== null && index < current) this.selectedStepIndex.set(current - 1)
    }

    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  onSelectedStepFieldChange(
    field: 'finger' | 'fret' | 'string',
    event: InputNumberInputEvent,
  ): void {
    if (this.readOnly) return
    const index = this.selectedStepIndex()
    if (index === null) return
    const rawValue = typeof event.value === 'number' ? event.value : null
    if (rawValue === null) return
    const [min, max] = STEP_FIELD_BOUNDS[field]
    const value = Math.min(max, Math.max(min, rawValue))
    this.steps.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  onSelectedStepTechniqueChange(technique: ExecutionTechnique): void {
    if (this.readOnly) return
    const index = this.selectedStepIndex()
    if (index === null) return
    this.steps.update((s) => {
      const copy = [...s]
      copy[index] = { ...copy[index], technique }
      return copy
    })
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  onStepDropped(event: CdkDragDrop<SpiderwalkStep[]>): void {
    if (this.readOnly) return
    const selected = this.selectedStep()
    this.steps.update((s) => {
      const copy = [...s]
      moveItemInArray(copy, event.previousIndex, event.currentIndex)
      return copy
    })
    if (selected) this.selectedStepIndex.set(this.steps().indexOf(selected))
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  setDisplayMode(mode: 'score' | 'tab' | 'scoretab'): void {
    this.displayMode.set(mode)
    if (!this.api || !this.alphaTabModule) return
    const alphaTab = this.alphaTabModule
    const profile = {
      tab: alphaTab.StaveProfile.Tab,
      score: alphaTab.StaveProfile.Score,
      scoretab: alphaTab.StaveProfile.ScoreTab,
    }[mode]
    this.api.settings.display.staveProfile = profile
    this.api.updateSettings()
    this.api.render()
  }

  togglePlayPause(): void {
    this.api?.playPause()
  }

  toggleMute(): void {
    this.isMuted.update((v) => !v)
    if (this.api) this.api.masterVolume = this.isMuted() ? 0 : 1
  }

  onSave(): void {
    if (this.readOnly) return
    this.isTouched.set(true)
    if (!this.canSave()) return
    this.formSaved.emit({
      name: this.form.controls.name.value.trim(),
      steps: this.steps(),
    })
  }
}
