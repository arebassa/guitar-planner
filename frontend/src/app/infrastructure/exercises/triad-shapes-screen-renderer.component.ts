import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

@Component({
  selector: 'app-triad-shapes-screen-renderer',
  standalone: true,
  imports: [TranslatePipe],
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
    `,
  ],
  template: `
    @if (drill(); as drill) {
      <div class="renderer-grid">
        <div class="renderer-row">
          <span class="renderer-label">{{
            'library.triad_shape_drill.field.name' | translate
          }}</span>
          <span class="renderer-value">{{ drill.name }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.fret_window' | translate }}</span>
          <span class="renderer-value">{{ drill.fretFrom }}–{{ drill.fretTo }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.roots' | translate }}</span>
          <span class="renderer-value">{{ drill.roots.join(' · ') }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.qualities' | translate }}</span>
          <span class="renderer-value">{{ qualityLabels() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.string_sets' | translate }}</span>
          <span class="renderer-value">{{ stringSetLabels() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.inversions' | translate }}</span>
          <span class="renderer-value">{{ inversionLabels() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_shapes.timer_mode' | translate }}</span>
          <span class="renderer-value">{{ timerLabel() }}</span>
        </div>
      </div>
    }
  `,
})
export class TriadShapesScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly drillService = inject(TriadShapeDrillService)
  private readonly t = inject(TranslateService)

  readonly drill = signal<TriadShapeDrill | null>(null)

  async ngOnInit(): Promise<void> {
    const drillId = this.payload['triadShapeDrillId']
    if (typeof drillId === 'string' && drillId) {
      try {
        this.drill.set(await this.drillService.getOne(drillId))
      } catch {
        // drill not found — show nothing
      }
    }
  }

  qualityLabels(): string {
    return (
      this.drill()?.qualities.map((q) => this.t.instant('library.triad_shape.quality.' + q)) ?? []
    ).join(' · ')
  }

  stringSetLabels(): string {
    return (
      this.drill()?.stringSets.map((s) => this.t.instant('library.triad_shape.string_set.' + s)) ??
      []
    ).join(' · ')
  }

  inversionLabels(): string {
    return (
      this.drill()?.inversions.map((i) => this.t.instant('library.triad_shape.inversion.' + i)) ??
      []
    ).join(' · ')
  }

  timerLabel(): string {
    const drill = this.drill()
    const timer = drill?.timer
    if (!drill || !timer) return '—'
    if (timer.mode === 'countdown') return `Cuenta atrás — ${timer.seconds} s`
    if (timer.mode === 'metronome') return `Metrónomo — ${drill.beatsPerShape} tiempos/forma`
    return 'Libre'
  }
}
