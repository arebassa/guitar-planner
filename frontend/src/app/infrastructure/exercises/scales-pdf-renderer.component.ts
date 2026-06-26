import { Component, Input } from '@angular/core'
import { SCALE_TYPE_LABELS, type ScaleType, type ScaleDirection } from '../../domain/scale'

@Component({
  selector: 'app-scales-pdf-renderer',
  standalone: true,
  imports: [],
  template: `
    <div>
      <strong>{{ scaleName }}</strong
      ><br />
      Dirección: {{ directionLabel }}<br />
      Vista: {{ displayModeLabel }}<br />
      @if (payload['scaleFingerId']) {
        Posición: una específica
      } @else {
        Posición: todas las posiciones
      }
    </div>
  `,
})
export class ScalesPdfRendererComponent {
  @Input({ required: true }) payload!: Record<string, unknown>

  get scaleName(): string {
    return (this.payload['scaleName'] as string | undefined) ?? 'Escala'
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
}
