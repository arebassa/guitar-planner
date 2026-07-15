import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  inject,
  signal,
  computed,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { ScaleService } from '../../application/scale.service'
import { ScaleFingeringDiagramComponent } from '../library/scale-fingering-diagram.component'
import type { Scale, ScaleFingering, ScaleDisplayMode, ScaleDirection } from '../../domain/scale'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from '../../domain/user-settings'

@Component({
  selector: 'app-scales-execution',
  standalone: true,
  imports: [TranslatePipe, ScaleFingeringDiagramComponent],
  styles: [
    `
      :host {
        display: block;
      }
      .header {
        margin-bottom: 16px;
      }
      .scale-name {
        font-size: 1.3rem;
        font-weight: 700;
        color: var(--primary-color);
        margin-bottom: 6px;
      }
      .badges {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .badge {
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 600;
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        border: 1px solid var(--surface-border);
      }
      .badge.dir {
        color: var(--primary-color);
        border-color: var(--primary-color);
      }
      .display-toggle {
        display: flex;
        gap: 0;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        overflow: hidden;
        width: fit-content;
        margin-bottom: 20px;
      }
      .toggle-btn {
        padding: 5px 14px;
        font-size: 0.8rem;
        cursor: pointer;
        background: transparent;
        border: none;
        border-right: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
        transition: all 0.15s;
      }
      .toggle-btn:last-child {
        border-right: none;
      }
      .toggle-btn.active {
        background: var(--primary-color);
        color: #0f172a;
        font-weight: 600;
      }
      .fingerings {
        display: flex;
        flex-direction: column;
        gap: 20px;
        overflow-x: auto;
      }
      .fingering-block {
        display: flex;
        flex-direction: column;
        /* Not align-items: center — a centered flex item shrinks to its own
           content width, which is exactly the diagram's current SVG width.
           That defeats Maximized Fretboard Sizing (issue #375): its
           ResizeObserver measures this element's child (app-scale-fingering-
           diagram) as the "available container width", and a shrink-wrapped
           parent always reports back whatever size the SVG already is — a
           circular, stuck-at-1x measurement. Centering happens inside
           ScaleFingeringDiagramComponent's own host instead. */
      }
      .fingering-title {
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--text-color-secondary);
        margin-bottom: 6px;
        text-align: center;
      }
      .loading {
        color: var(--text-color-secondary);
        font-size: 0.9rem;
      }
      .error {
        color: var(--danger);
        font-size: 0.9rem;
      }
    `,
  ],
  template: `
    @if (loading()) {
      <div class="loading">{{ 'common.loading' | translate }}</div>
    } @else if (error()) {
      <div class="error">{{ 'exercise.scales.load_error' | translate }}</div>
    } @else if (scale()) {
      <div class="header">
        <div class="scale-name">{{ scale()!.name }}</div>
        <div class="badges">
          <span class="badge">{{ scale()!.root }}</span>
          <span class="badge">{{ scaleTypeLabel }}</span>
          <span class="badge dir">{{ directionLabel }}</span>
          @if (bpm) {
            <span class="badge">{{ bpm }} BPM</span>
          }
        </div>
      </div>

      <div class="display-toggle">
        @for (m of displayModes; track m.value) {
          <button
            class="toggle-btn"
            [class.active]="currentDisplayMode() === m.value"
            (click)="currentDisplayMode.set(m.value)"
          >
            {{ m.label }}
          </button>
        }
      </div>

      <div class="fingerings">
        @for (f of shownFingerings(); track f.id) {
          <div class="fingering-block">
            <div class="fingering-title">{{ f.label }}</div>
            <app-scale-fingering-diagram
              [fingering]="f"
              [displayMode]="currentDisplayMode()"
              [root]="scale()!.root"
              [scaleType]="scale()!.scaleType"
              size="lg"
              [maximized]="maximized"
            />
          </div>
        }
      </div>
    }
  `,
})
export class ScalesExecutionComponent implements ExerciseExecutionComponent, OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm?: number | null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly scaleService = inject(ScaleService)

  readonly scale = signal<Scale | null>(null)
  readonly loading = signal(true)
  readonly error = signal(false)
  readonly currentDisplayMode = signal<ScaleDisplayMode>('note')

  readonly displayModes: Array<{ value: ScaleDisplayMode; label: string }> = [
    { value: 'empty', label: 'Posición' },
    { value: 'note', label: 'Nota' },
    { value: 'interval', label: 'Intervalo' },
    { value: 'finger', label: 'Dedo' },
  ]

  readonly shownFingerings = computed<ScaleFingering[]>(() => {
    const s = this.scale()
    if (!s) return []
    const fid = this.payload['scaleFingerId'] as string | null
    if (fid) return s.fingerings.filter((f) => f.id === fid)
    return s.fingerings
  })

  get scaleTypeLabel(): string {
    return this.scale()?.scaleType.name ?? ''
  }

  get directionLabel(): string {
    const d = this.payload['direction'] as ScaleDirection | undefined
    const map: Record<ScaleDirection, string> = {
      ascending: 'Ascendente',
      descending: 'Descendente',
      both: 'Ambas',
    }
    return d ? (map[d] ?? d) : ''
  }

  async ngOnInit(): Promise<void> {
    const dm = this.payload['displayMode'] as ScaleDisplayMode | undefined
    if (dm) this.currentDisplayMode.set(dm)

    const id = this.payload['scaleId'] as string | undefined
    if (!id) {
      this.loading.set(false)
      this.error.set(true)
      return
    }
    try {
      this.scale.set(await this.scaleService.getById(id))
    } catch {
      this.error.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  start(): void {
    // Display-only — no timer/quiz of its own to start.
  }

  finish(): void {
    this.completed.emit(null)
  }
}
