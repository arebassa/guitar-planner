import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

const QUALITY_LABEL: Record<string, string> = {
  major: 'Mayor',
  minor: 'Menor',
  diminished: 'Disminuida',
  augmented: 'Aumentada',
}
const STRING_SET_LABEL: Record<string, string> = {
  '6-5-4': 'Cuerdas 6-5-4',
  '5-4-3': 'Cuerdas 5-4-3',
  '4-3-2': 'Cuerdas 4-3-2',
  '3-2-1': 'Cuerdas 3-2-1',
}
const INVERSION_LABEL: Record<string, string> = {
  root: 'Raíz',
  first: '1ª inversión',
  second: '2ª inversión',
}

@Component({
  selector: 'app-triad-shapes-pdf-renderer',
  standalone: true,
  imports: [],
  styles: [
    `
      :host {
        display: block;
        font-size: 0.85rem;
        line-height: 1.6;
      }
      .pdf-row {
        display: flex;
        gap: 8px;
      }
      .pdf-label {
        font-weight: 700;
        min-width: 130px;
        flex-shrink: 0;
      }
    `,
  ],
  template: `
    @if (drill(); as drill) {
      <div>
        <div class="pdf-row">
          <span class="pdf-label">Nombre:</span><span>{{ drill.name }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Trastes:</span
          ><span>{{ drill.fretFrom }}–{{ drill.fretTo }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Raíces:</span><span>{{ drill.roots.join(', ') }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Calidades:</span><span>{{ qualitiesLabel }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Juegos de cuerdas:</span><span>{{ stringSetsLabel }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Inversiones:</span><span>{{ inversionsLabel }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Temporizador:</span><span>{{ timerLabel }}</span>
        </div>
      </div>
    }
  `,
})
export class TriadShapesPdfRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly drillService = inject(TriadShapeDrillService)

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

  get qualitiesLabel(): string {
    return (this.drill()?.qualities ?? []).map((q) => QUALITY_LABEL[q] ?? q).join(' · ')
  }

  get stringSetsLabel(): string {
    return (this.drill()?.stringSets ?? []).map((s) => STRING_SET_LABEL[s] ?? s).join(' · ')
  }

  get inversionsLabel(): string {
    return (this.drill()?.inversions ?? []).map((i) => INVERSION_LABEL[i] ?? i).join(' · ')
  }

  get timerLabel(): string {
    const drill = this.drill()
    const timer = drill?.timer
    if (!drill || !timer) return '—'
    if (timer.mode === 'countdown') return `Cuenta atrás: ${timer.seconds} s`
    if (timer.mode === 'metronome') return `Metrónomo: ${drill.beatsPerShape} tiempos/forma`
    return 'Libre'
  }
}
