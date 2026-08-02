import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TriadDrillService } from '../../application/triad-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { TriadDrill } from '../../domain/triad-drill'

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
const INVERSION_MODE_LABEL: Record<string, string> = {
  fixed: 'Inversión fija',
  all_three: 'Las 3 inversiones',
  closest: 'Más cercana (voice leading)',
}

@Component({
  selector: 'app-triad-changes-pdf-renderer',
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
          <span class="pdf-label">Escala:</span><span>{{ scaleName() }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Grados:</span><span>{{ drill.selectedDegrees.length }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Juegos de cuerdas:</span><span>{{ stringSetsLabel }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Estrategia:</span><span>{{ inversionModeLabel }}</span>
        </div>
        <div class="pdf-row">
          <span class="pdf-label">Avance:</span><span>{{ advanceModeLabel }}</span>
        </div>
      </div>
    }
  `,
})
export class TriadChangesPdfRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly drillService = inject(TriadDrillService)
  private readonly scaleService = inject(ScaleService)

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

  get stringSetsLabel(): string {
    return (this.drill()?.stringSets ?? []).map((s) => STRING_SET_LABEL[s] ?? s).join(' · ')
  }

  get inversionModeLabel(): string {
    const drill = this.drill()
    if (!drill) return ''
    const base = INVERSION_MODE_LABEL[drill.inversionMode] ?? drill.inversionMode
    if (drill.inversionMode === 'fixed' && drill.inversion) {
      return `${base} (${INVERSION_LABEL[drill.inversion] ?? drill.inversion})`
    }
    return base
  }

  get advanceModeLabel(): string {
    const drill = this.drill()
    if (!drill) return ''
    return drill.advanceMode === 'bpm' ? `BPM — ${drill.beatsPerChord} tiempos/acorde` : 'Manual'
  }
}
