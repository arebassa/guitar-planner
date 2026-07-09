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
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { ProgressBar } from 'primeng/progressbar'
import { CatalogService } from '../../application/catalog.service'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import type { ExecutionKeybindings } from '../../domain/user-settings'

/**
 * Execution component for the `repertoire` exercise type. Displays payload
 * fields (title, artist, section, work status, BPM progress) — nothing
 * previously showed this during execution at all. Self-sufficient: resolves
 * the status label from the `repertoire_status` catalog itself. Owns its own
 * "finish" trigger. See ADR-0042.
 */
@Component({
  selector: 'app-repertoire-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, ProgressBar],
  styles: [
    `
      .repertoire-execution {
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 32px;
      }
      .repertoire-header {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .repertoire-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--primary-color);
        margin: 0;
      }
      .repertoire-artist {
        font-size: var(--text-base);
        color: var(--text-color-secondary);
      }
      .repertoire-section {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .status-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .status-label {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .bpm-progress {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .bpm-progress__values {
        display: flex;
        align-items: baseline;
        justify-content: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .bpm-current {
        font-size: var(--text-2xl);
        font-weight: 700;
        color: var(--primary-color);
      }
      .bpm-target {
        font-size: var(--text-xl);
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .bpm-unit {
        font-size: var(--text-sm);
        font-weight: 400;
        margin-left: 2px;
      }
      .bpm-arrow {
        color: var(--text-color-secondary);
        font-size: 1.2rem;
      }
      .bpm-solo {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-size: var(--text-lg);
        color: var(--text-color-secondary);
      }
      .repertoire-execution__footer {
        display: flex;
        justify-content: center;
        margin-top: 8px;
      }
    `,
  ],
  template: `
    <div class="repertoire-execution">
      <div class="repertoire-header">
        <h2 class="repertoire-title">{{ title }}</h2>
        @if (artist) {
          <span class="repertoire-artist">{{ artist }}</span>
        }
        @if (section) {
          <span class="repertoire-section">
            <i class="pi pi-tag"></i>
            {{ section }}
          </span>
        }
      </div>

      @if (statusI18nKey()) {
        <div class="status-row">
          <span class="status-label">{{ 'exercise.repertoire.field.status' | translate }}</span>
          <p-tag [value]="statusI18nKey()! | translate" severity="secondary" />
        </div>
      }

      @if (currentBpm !== null && targetBpm !== null) {
        <div class="bpm-progress">
          <div class="bpm-progress__values">
            <span class="bpm-current">{{ currentBpm }}<span class="bpm-unit">bpm</span></span>
            <i class="pi pi-arrow-right bpm-arrow"></i>
            <span class="bpm-target">{{ targetBpm }}<span class="bpm-unit">bpm</span></span>
          </div>
          <p-progressbar [value]="bpmProgress()!" [showValue]="false" styleClass="bpm-bar" />
        </div>
      } @else if (currentBpm !== null && targetBpm === null) {
        <div class="bpm-solo">
          <i class="pi pi-wave-pulse"></i>
          <span>{{ currentBpm }} bpm</span>
        </div>
      }

      <div class="repertoire-execution__footer">
        <p-button [label]="'repertoire.execution.finish' | translate" (onClick)="onFinish()" />
      </div>
    </div>
  `,
})
export class RepertoireExecutionComponent implements ExerciseExecutionComponent, OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly catalogSvc = inject(CatalogService)

  readonly statusI18nKey = signal<string | null>(null)

  get title(): string {
    return (this.payload['title'] as string) ?? ''
  }

  get artist(): string | null {
    return (this.payload['artist'] as string) ?? null
  }

  get section(): string | null {
    return (this.payload['section'] as string) ?? null
  }

  get currentBpm(): number | null {
    return (this.payload['currentBpm'] as number) ?? null
  }

  get targetBpm(): number | null {
    return (this.payload['targetBpm'] as number) ?? null
  }

  readonly bpmProgress = computed<number | null>(() => {
    const cur = this.currentBpm
    const tgt = this.targetBpm
    if (cur === null || tgt === null || tgt === 0) return null
    return Math.min(100, Math.round((cur / tgt) * 100))
  })

  async ngOnInit(): Promise<void> {
    const status = this.payload['status'] as string | undefined
    if (!status) return
    try {
      const entries = await this.catalogSvc.getValues('repertoire_status')
      const entry = entries.find((e) => e.key === status)
      if (entry) this.statusI18nKey.set(entry.i18nKey)
    } catch {
      this.statusI18nKey.set(null)
    }
  }

  onFinish(): void {
    this.completed.emit(null)
  }
}
