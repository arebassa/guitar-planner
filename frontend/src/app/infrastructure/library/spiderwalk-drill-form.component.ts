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
  defaultTechnique: ExecutionTechnique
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
      .step-list {
        display: grid;
        /* Explicit column counts per breakpoint rather than
           repeat(auto-fill, minmax(...)): auto-fill's "largest non-flexible
           track size" rule under-counts columns and leaves huge empty gaps
           inside each card at typical page widths. 4 columns on desktop
           deliberately mirrors BEATS_PER_BAR (spiderwalk-score-builder.ts)
           — one grid row of steps lines up with exactly one 4/4 compás. */
        grid-template-columns: 1fr;
        gap: 12px;
        align-items: start;
        justify-content: center;
        max-height: 420px;
        overflow-y: auto;
        padding-right: 4px;
      }
      .step-row {
        /* Grid items default to min-width: auto, refusing to shrink below
           their content's intrinsic min-content size — without this the row
           overflowed its assigned 1fr column instead of fitting it. */
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px 12px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .step-row__line {
        display: flex;
        align-items: flex-end;
        gap: 8px;
      }
      .step-drag-handle {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 36px;
        color: var(--text-color-secondary);
        cursor: grab;
      }
      .step-field {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .step-field--technique {
        flex: 1;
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
      ::ng-deep .step-row .p-inputnumber-input {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        padding: 6px 30px 6px 8px !important;
        text-align: left;
      }
      .step-technique-select {
        width: 100%;
      }
      .step-remove-button {
        margin-left: auto;
      }
      .add-step-row {
        display: flex;
        margin-top: 4px;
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
      @media (min-width: 600px) {
        .step-list {
          /* minmax(0, 300px), not 1fr: 1fr stretches each card to fill
             whatever space is left over, and on a fluid-width page that
             meant cards (and the Técnica select at width: 100% inside them)
             ballooned far past what their content needs on a wide screen.
             Capping the track size keeps cards a comfortable, fixed width
             regardless of viewport, left-aligned with the leftover space
             simply left empty instead of stretched into. */
          grid-template-columns: repeat(2, minmax(0, 300px));
        }
      }
      @media (min-width: 1400px) {
        .step-list {
          grid-template-columns: repeat(4, minmax(0, 300px));
        }
      }
      @media (max-width: 767px) {
        .form-actions {
          flex-direction: column-reverse;
          align-items: stretch;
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

      <!-- Técnica por defecto -->
      <div class="section-card">
        <h2 class="section-title">
          {{ 'library.spiderwalk_drill.section.default_technique' | translate }}
        </h2>
        <div class="form-field">
          <label class="form-label">{{
            'library.spiderwalk_drill.field.default_technique' | translate
          }}</label>
          <p-selectbutton
            [options]="defaultTechniqueOptions"
            optionLabel="label"
            optionValue="value"
            [ngModel]="defaultTechnique()"
            [ngModelOptions]="{ standalone: true }"
            [allowEmpty]="false"
            [disabled]="readOnly"
            (onChange)="setDefaultTechnique($event.value)"
          >
            <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
          </p-selectbutton>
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
              class="step-list"
              cdkDropList
              cdkDropListOrientation="mixed"
              (cdkDropListDropped)="onStepDropped($event)"
            >
              @for (step of steps(); track $index; let i = $index) {
                <div class="step-row" cdkDrag [cdkDragDisabled]="readOnly">
                  <div class="step-row__line">
                    <div
                      class="step-drag-handle"
                      cdkDragHandle
                      [attr.aria-label]="'library.spiderwalk_drill.step.reorder' | translate"
                    >
                      <i class="pi pi-bars"></i>
                    </div>

                    <div class="step-field">
                      <label class="step-field-label">{{
                        'library.spiderwalk_drill.step.finger' | translate
                      }}</label>
                      <p-inputnumber
                        [ngModel]="step.finger"
                        [ngModelOptions]="{ standalone: true }"
                        [min]="1"
                        [max]="4"
                        [showButtons]="true"
                        buttonLayout="stacked"
                        [step]="1"
                        styleClass="step-input--narrow"
                        [disabled]="readOnly"
                        (onInput)="onStepFieldChange(i, 'finger', $event)"
                      />
                    </div>

                    <div class="step-field">
                      <label class="step-field-label">{{
                        'library.spiderwalk_drill.step.fret' | translate
                      }}</label>
                      <p-inputnumber
                        [ngModel]="step.fret"
                        [ngModelOptions]="{ standalone: true }"
                        [min]="0"
                        [max]="22"
                        [showButtons]="true"
                        buttonLayout="stacked"
                        [step]="1"
                        styleClass="step-input"
                        [disabled]="readOnly"
                        (onInput)="onStepFieldChange(i, 'fret', $event)"
                      />
                    </div>

                    <div class="step-field">
                      <label class="step-field-label">{{
                        'library.spiderwalk_drill.step.string' | translate
                      }}</label>
                      <p-inputnumber
                        [ngModel]="step.string"
                        [ngModelOptions]="{ standalone: true }"
                        [min]="1"
                        [max]="6"
                        [showButtons]="true"
                        buttonLayout="stacked"
                        [step]="1"
                        styleClass="step-input--narrow"
                        [disabled]="readOnly"
                        (onInput)="onStepFieldChange(i, 'string', $event)"
                      />
                    </div>

                    @if (!readOnly) {
                      <p-button
                        [text]="true"
                        severity="secondary"
                        size="small"
                        icon="pi pi-times"
                        styleClass="step-remove-button"
                        [ariaLabel]="'library.spiderwalk_drill.step.remove' | translate"
                        [pTooltip]="'library.spiderwalk_drill.step.remove' | translate"
                        tooltipPosition="top"
                        (onClick)="removeStep(i)"
                      />
                    }
                  </div>

                  <div class="step-row__line">
                    <div class="step-field step-field--technique">
                      <label class="step-field-label">{{
                        'library.spiderwalk_drill.step.technique' | translate
                      }}</label>
                      <p-select
                        [options]="stepTechniqueOptions"
                        optionLabel="label"
                        optionValue="value"
                        [ngModel]="step.technique"
                        [ngModelOptions]="{ standalone: true }"
                        styleClass="step-technique-select"
                        [disabled]="readOnly"
                        (onChange)="onStepTechniqueChange(i, $event.value)"
                      >
                        <ng-template #selectedItem let-opt>{{ opt.label | translate }}</ng-template>
                        <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
                      </p-select>
                    </div>
                  </div>
                </div>
              }
            </div>

            @if (!readOnly) {
              <div class="add-step-row">
                <p-button
                  severity="secondary"
                  [outlined]="true"
                  size="small"
                  [label]="'library.spiderwalk_drill.step.add' | translate"
                  icon="pi pi-plus"
                  (onClick)="addStep()"
                />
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
export class SpiderwalkDrillFormComponent implements OnInit, OnDestroy {
  @Input() initialValue: SpiderwalkDrill | null = null
  @Input() saving = false
  @Input() readOnly = false
  @Output() formSaved = new EventEmitter<SpiderwalkDrillFormValue>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild('previewContainer') private previewContainer?: ElementRef<HTMLDivElement>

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

  readonly defaultTechnique = signal<ExecutionTechnique>('free_picking')
  readonly steps = signal<SpiderwalkStep[]>([])
  readonly isTouched = signal(false)

  readonly displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
  readonly isPlaying = signal(false)
  readonly isMuted = signal(false)
  readonly previewLoading = signal(true)
  readonly previewError = signal(false)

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
  readonly defaultTechniqueOptions = EXECUTION_TECHNIQUES.map((value) => ({
    value,
    label: `library.spiderwalk_drill.technique.${value}`,
  }))

  readonly stepTechniqueOptions = [
    { value: null, label: 'library.spiderwalk_drill.technique.inherit' },
    ...this.defaultTechniqueOptions,
  ]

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

  firstValidationMsg(): string | undefined {
    const key = this.pendingValidations()[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  ngOnInit(): void {
    if (this.initialValue) {
      this.form.patchValue({ name: this.initialValue.name })
      this.defaultTechnique.set(this.initialValue.defaultTechnique)
      this.steps.set([...this.initialValue.steps])
    }
    if (this.readOnly) this.form.disable({ emitEvent: false })
    void this.initAlphaTab()
  }

  ngOnDestroy(): void {
    if (this.renderDebounceRef) clearTimeout(this.renderDebounceRef)
    this.previewResizeObserver?.disconnect()
    this.api?.destroy()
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
    const { score } = buildSpiderwalkScore(
      this.steps(),
      this.defaultTechnique(),
      PREVIEW_TEMPO,
      this.alphaTabModule,
    )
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

  addStep(): void {
    if (this.readOnly) return
    const current = this.steps()
    const last = current[current.length - 1]
    const newStep: SpiderwalkStep = last
      ? {
          finger: (last.finger % 4) + 1,
          fret: Math.min(last.fret + 1, STEP_FIELD_BOUNDS.fret[1]),
          string: last.string,
          technique: null,
        }
      : { finger: 1, fret: 1, string: 6, technique: null }
    this.steps.set([...current, newStep])
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  removeStep(index: number): void {
    if (this.readOnly) return
    this.steps.set(this.steps().filter((_, i) => i !== index))
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  onStepFieldChange(
    index: number,
    field: 'finger' | 'fret' | 'string',
    event: InputNumberInputEvent,
  ): void {
    if (this.readOnly) return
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

  onStepTechniqueChange(index: number, technique: ExecutionTechnique | null): void {
    if (this.readOnly) return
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
    this.steps.update((s) => {
      const copy = [...s]
      moveItemInArray(copy, event.previousIndex, event.currentIndex)
      return copy
    })
    this.isTouched.set(true)
    this.scheduleRenderPreview()
  }

  setDefaultTechnique(value: ExecutionTechnique): void {
    if (this.readOnly) return
    this.defaultTechnique.set(value)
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
      defaultTechnique: this.defaultTechnique(),
      steps: this.steps(),
    })
  }
}
