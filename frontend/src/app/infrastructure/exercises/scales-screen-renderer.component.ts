import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { RouterModule } from '@angular/router'
import { TranslatePipe } from '@ngx-translate/core'
import { ScaleService } from '../../application/scale.service'
import { ScaleFingeringDiagramComponent } from '../library/scale-fingering-diagram.component'
import type { Scale } from '../../domain/scale'
import { SCALE_TYPE_LABELS, type ScaleType, type ScaleDirection } from '../../domain/scale'

@Component({
  selector: 'app-scales-screen-renderer',
  standalone: true,
  imports: [TranslatePipe, RouterModule, ScaleFingeringDiagramComponent],
  styles: [
    `
      :host {
        display: block;
      }
      .renderer-grid {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .renderer-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 0.85rem;
      }
      .renderer-label {
        color: var(--text-muted);
        text-transform: uppercase;
        font-size: 0.72rem;
        letter-spacing: 0.04em;
        min-width: 110px;
        flex-shrink: 0;
      }
      .renderer-value {
        color: var(--text);
      }
      .scale-link {
        color: var(--primary-color);
        text-decoration: none;
        font-weight: 600;
      }
      .scale-link:hover {
        text-decoration: underline;
      }
    `,
  ],
  template: `
    @if (scale()) {
      <div class="renderer-grid">
        <div class="renderer-row">
          <span class="renderer-label">{{ 'library.scale.name' | translate }}</span>
          <a class="scale-link" [routerLink]="['/library/scales', scale()!.id]">{{
            scale()!.name
          }}</a>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.scales.direction' | translate }}</span>
          <span class="renderer-value">{{ directionLabel }}</span>
        </div>
        @if (payload['scaleFingerId']) {
          <div class="renderer-row">
            <span class="renderer-label">{{ 'exercise.scales.fingering' | translate }}</span>
            <span class="renderer-value">{{ fingeringLabel }}</span>
          </div>
        } @else {
          <div class="renderer-row">
            <span class="renderer-label">{{ 'exercise.scales.fingering' | translate }}</span>
            <span class="renderer-value"
              >{{ 'exercise.scales.all_positions' | translate }} ({{
                scale()!.fingerings.length
              }})</span
            >
          </div>
        }
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.scales.display_mode' | translate }}</span>
          <span class="renderer-value">{{ displayModeLabel }}</span>
        </div>
      </div>
    }
  `,
})
export class ScalesScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly scaleService = inject(ScaleService)
  readonly scale = signal<Scale | null>(null)

  async ngOnInit(): Promise<void> {
    const id = this.payload['scaleId']
    if (typeof id === 'string' && id) {
      try {
        this.scale.set(await this.scaleService.getById(id))
      } catch {
        /* not found */
      }
    }
  }

  get directionLabel(): string {
    const d = this.payload['direction'] as ScaleDirection | undefined
    const map: Record<ScaleDirection, string> = {
      ascending: 'Ascendente',
      descending: 'Descendente',
      both: 'Ambas',
    }
    return d ? (map[d] ?? d) : '—'
  }

  get displayModeLabel(): string {
    const m = this.payload['displayMode'] as string | undefined
    const map: Record<string, string> = {
      empty: 'Solo posición',
      note: 'Nota',
      interval: 'Intervalo',
      finger: 'Dedo',
    }
    return m ? (map[m] ?? m) : '—'
  }

  get fingeringLabel(): string {
    const fid = this.payload['scaleFingerId'] as string | undefined
    const s = this.scale()
    if (!s || !fid) return '—'
    return s.fingerings.find((f) => f.id === fid)?.label ?? '—'
  }
}
