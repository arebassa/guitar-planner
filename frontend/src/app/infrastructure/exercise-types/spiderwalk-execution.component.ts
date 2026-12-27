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
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { ProgressSpinner } from 'primeng/progressspinner'
import { SelectButton } from 'primeng/selectbutton'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import {
  ALPHATAB_WORKER_SCRIPT,
  ALPHATAB_WORKLET_SCRIPT,
  ALPHATAB_FONT_DIRECTORY,
  ALPHATAB_SOUNDFONT,
} from '../shared/alphatab-assets'
import { buildSpiderwalkScore } from '../shared/spiderwalk-score-builder'
import { SpiderwalkDrillService } from '../../application/spiderwalk-drill.service'
import type { SpiderwalkDrill } from '../../domain/spiderwalk-drill'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'

export interface SpiderwalkPayloadV1 {
  version: 1
  spiderwalkDrillId: string
}

@Component({
  selector: 'app-spiderwalk-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Message,
    ProgressSpinner,
    SelectButton,
    Tooltip,
    FretboardSvgComponent,
  ],
  styles: [
    `
      .spiderwalk-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .spiderwalk-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
        flex-wrap: wrap;
        gap: 8px;
      }
      .tab-container-wrap {
        position: relative;
        flex: 1;
        min-height: 200px;
      }
      .tab-container {
        width: 100%;
        height: 100%;
        overflow-x: auto;
        background: #fff;
      }
      .tab-loading-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
      .fretboard-section {
        border-top: 1px solid var(--surface-border);
        padding: 16px;
        flex-shrink: 0;
        display: flex;
        justify-content: center;
        overflow-x: auto;
      }
      @media (max-width: 479px) {
        .spiderwalk-header {
          flex-direction: column;
          align-items: flex-start;
        }
        .tab-container-wrap {
          min-height: 160px;
        }
      }
    `,
  ],
  template: `
    <div class="spiderwalk-execution">
      @if (drillError()) {
        <p-message severity="error">
          {{ 'exercise.spiderwalk.execution.drill_load_error' | translate }}
        </p-message>
      } @else if (drill()) {
        <div class="spiderwalk-header">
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
          <p-button
            [text]="true"
            severity="secondary"
            [icon]="showFretboard() ? 'pi pi-eye-slash' : 'pi pi-eye'"
            [ariaLabel]="
              (showFretboard()
                ? 'exercise.spiderwalk.execution.hide_fretboard'
                : 'exercise.spiderwalk.execution.show_fretboard'
              ) | translate
            "
            [pTooltip]="
              (showFretboard()
                ? 'exercise.spiderwalk.execution.hide_fretboard'
                : 'exercise.spiderwalk.execution.show_fretboard'
              ) | translate
            "
            tooltipPosition="bottom"
            (onClick)="showFretboard.update((v) => !v)"
          />
        </div>

        <div class="tab-container-wrap">
          @if (previewLoading()) {
            <p-progressspinner [strokeWidth]="'3'" styleClass="tab-loading-spinner" />
          } @else if (previewError()) {
            <p-message severity="error">
              {{ 'exercise.spiderwalk.execution.render_error' | translate }}
            </p-message>
          }
          <div #tabContainer class="tab-container"></div>
        </div>

        @if (showFretboard()) {
          <div class="fretboard-section">
            <app-fretboard-svg
              [fretFrom]="0"
              [fretTo]="22"
              [strings]="allStrings"
              [markers]="currentStepMarker()"
              [maximized]="maximized"
            />
          </div>
        }
      }
    </div>
  `,
})
export class SpiderwalkExecutionComponent implements ExerciseExecutionComponent, OnInit, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  @ViewChild('tabContainer') private tabContainer?: ElementRef<HTMLDivElement>

  private readonly spiderwalkDrillService = inject(SpiderwalkDrillService)

  readonly allStrings = [1, 2, 3, 4, 5, 6]

  get typedPayload(): SpiderwalkPayloadV1 {
    return this.payload as unknown as SpiderwalkPayloadV1
  }

  get effectiveBpm(): number {
    return this.bpm && this.bpm > 0 ? this.bpm : 60
  }

  readonly drill = signal<SpiderwalkDrill | null>(null)
  readonly drillError = signal(false)

  readonly previewLoading = signal(true)
  readonly previewError = signal(false)

  readonly displayMode = signal<'score' | 'tab' | 'scoretab'>('tab')
  readonly showFretboard = signal(false)
  readonly isPlaying = signal(false)

  readonly currentStepIndex = signal<number | null>(null)

  readonly currentStepMarker = computed<FretboardMarker[]>(() => {
    const idx = this.currentStepIndex()
    const d = this.drill()
    if (idx === null || !d) return []
    const step = d.steps[idx]
    return step ? [{ string: step.string, fret: step.fret }] : []
  })

  // `label` holds the raw i18n key, translated reactively in the template
  // via `| translate` on the #item content template — precomputing it with
  // `this.t.instant(...)` here ran once at field-initialization time,
  // before the async-loaded translations file was necessarily ready,
  // permanently freezing the label at the untranslated fallback key on a
  // cold/cache-cleared load (see spiderwalk-drill-form.component.ts for the
  // same fix).
  readonly displayModeOptions = [
    { value: 'tab' as const, label: 'exercise.spiderwalk.execution.display.tab' },
    { value: 'score' as const, label: 'exercise.spiderwalk.execution.display.score' },
    { value: 'scoretab' as const, label: 'exercise.spiderwalk.execution.display.scoretab' },
  ]

  private api?: import('@coderline/alphatab').AlphaTabApi
  private alphaTabModule?: typeof import('@coderline/alphatab')
  private builtBeats: import('@coderline/alphatab').model.Beat[] = []

  async ngOnInit(): Promise<void> {
    const id = this.typedPayload.spiderwalkDrillId
    if (!id) {
      this.drillError.set(true)
      return
    }
    try {
      // ADR-0080: a Practice carries its drill; older ones read the library.
      const frozen = this.payload['config'] as SpiderwalkDrill | undefined
      this.drill.set(frozen ?? (await this.spiderwalkDrillService.getById(id)))
    } catch {
      this.drillError.set(true)
      return
    }
    await this.initAlphaTab()
  }

  ngOnDestroy(): void {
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

      const api = new alphaTab.AlphaTabApi(this.tabContainer!.nativeElement, {
        core: { fontDirectory: ALPHATAB_FONT_DIRECTORY, useWorkers: true },
        player: {
          playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
          soundFont: ALPHATAB_SOUNDFONT,
          outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
        },
        display: {
          staveProfile: alphaTab.StaveProfile.Tab,
          // One continuous horizontal line instead of wrapping each bar
          // onto its own system — a short drill pattern doesn't need the
          // vertical space multiple stacked systems would otherwise use.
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
      // The full pattern loops indefinitely until the student presses
      // "Terminar" (ADR-0050, decision 3) — AlphaTab's own isLooping handles
      // this natively, no custom repeat logic needed.
      api.isLooping = true
      api.error.on(() => this.previewError.set(true))
      api.renderFinished.on(() => this.previewLoading.set(false))
      api.playerStateChanged.on((e) => {
        this.isPlaying.set(e.state === alphaTab.synth.PlayerState.Playing)
      })
      api.playedBeatChanged.on((beat) => {
        const idx = this.builtBeats.indexOf(beat)
        this.currentStepIndex.set(idx >= 0 ? idx : null)
      })

      const drill = this.drill()!
      const { score, beats } = buildSpiderwalkScore(drill.steps, this.effectiveBpm, alphaTab)
      this.builtBeats = beats
      api.renderScore(score, [0])
    } catch {
      this.previewError.set(true)
    }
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

  start(): void {
    this.api?.play()
  }

  finish(): void {
    this.api?.pause()
    this.completed.emit(null)
  }

  pause(): void {
    this.api?.pause()
  }

  resume(): void {
    this.api?.play()
  }

  isPaused(): boolean {
    return !this.isPlaying()
  }
}
