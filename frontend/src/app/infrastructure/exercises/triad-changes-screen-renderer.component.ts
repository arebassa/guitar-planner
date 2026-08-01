import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { TriadDrillService } from '../../application/triad-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { TriadDrill } from '../../domain/triad-drill'

@Component({
  selector: 'app-triad-changes-screen-renderer',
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
          <span class="renderer-label">{{ 'library.triad_drill.field.name' | translate }}</span>
          <span class="renderer-value">{{ drill.name }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_changes.scale' | translate }}</span>
          <span class="renderer-value">{{ scaleName() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_changes.degrees' | translate }}</span>
          <span class="renderer-value">{{ drill.selectedDegrees.length }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.triad_changes.string_sets' | translate }}</span>
          <span class="renderer-value">{{ stringSetLabels() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.triad_changes.inversion_mode' | translate
          }}</span>
          <span class="renderer-value">{{ inversionModeLabel() }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.triad_changes.advance_mode' | translate
          }}</span>
          <span class="renderer-value">{{ advanceModeLabel() }}</span>
        </div>
      </div>
    }
  `,
})
export class TriadChangesScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly drillService = inject(TriadDrillService)
  private readonly scaleService = inject(ScaleService)
  private readonly t = inject(TranslateService)

  readonly drill = signal<TriadDrill | null>(null)
  readonly scaleName = signal('')

  async ngOnInit(): Promise<void> {
    const drillId = this.payload['triadDrillId']
    if (typeof drillId !== 'string' || !drillId) return
    try {
      const drill = await this.drillService.getById(drillId)
      this.drill.set(drill)
      try {
        const scale = await this.scaleService.getById(drill.scaleId)
        this.scaleName.set(scale.name)
      } catch {
        this.scaleName.set(drill.scaleId)
      }
    } catch {
      // drill not found — show nothing
    }
  }

  stringSetLabels(): string {
    return (
      this.drill()?.stringSets.map((s) => this.t.instant('library.triad_shape.string_set.' + s)) ??
      []
    ).join(' · ')
  }

  inversionModeLabel(): string {
    const drill = this.drill()
    if (!drill) return ''
    const base = this.t.instant('library.triad_drill.inversion_mode.' + drill.inversionMode)
    if (drill.inversionMode === 'fixed' && drill.inversion) {
      return `${base} (${this.t.instant('library.triad_shape.inversion.' + drill.inversion)})`
    }
    return base
  }

  advanceModeLabel(): string {
    const drill = this.drill()
    if (!drill) return ''
    if (drill.advanceMode === 'bpm') {
      return `${this.t.instant('library.triad_drill.field.advance_bpm')} — ${drill.beatsPerChord} ${this.t.instant('exercise.triad_changes.beats_per_chord_label')}`
    }
    return this.t.instant('library.triad_drill.field.advance_manual')
  }
}
