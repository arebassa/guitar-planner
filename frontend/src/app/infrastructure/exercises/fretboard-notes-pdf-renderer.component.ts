import { Component, Input } from '@angular/core'

const ENHARMONIC: Record<string, string> = {
  'C#': 'C# / Db',
  'D#': 'D# / Eb',
  'F#': 'F# / Gb',
  'G#': 'G# / Ab',
  'A#': 'A# / Bb',
}

@Component({
  selector: 'app-fretboard-notes-pdf-renderer',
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
    <div>
      <div class="pdf-row">
        <span class="pdf-label">Trastes:</span
        ><span>{{ payload['fretFrom'] }}–{{ payload['fretTo'] }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Cuerdas:</span><span>{{ stringsLabel }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Notas:</span><span>{{ notesLabel }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Cantidad:</span><span>{{ noteCountLabel }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Temporizador:</span><span>{{ timerLabel }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Respuestas:</span><span>{{ answerModeLabel }}</span>
      </div>
      <div class="pdf-row">
        <span class="pdf-label">Al fallar:</span><span>{{ wrongAnswerLabel }}</span>
      </div>
    </div>
  `,
})
export class FretboardNotesPdfRendererComponent {
  @Input({ required: true }) payload!: Record<string, unknown>

  get stringsLabel(): string {
    const strings = Array.isArray(this.payload['strings'])
      ? (this.payload['strings'] as number[])
      : []
    return strings.join(', ')
  }

  get notesLabel(): string {
    const notes = Array.isArray(this.payload['allowedNotes'])
      ? (this.payload['allowedNotes'] as string[])
      : []
    return notes.map((n) => ENHARMONIC[n] ?? n).join(' · ')
  }

  get noteCountLabel(): string {
    const c = this.payload['noteCount']
    return c === null || c === undefined ? 'Infinito' : String(c)
  }

  get timerLabel(): string {
    const timer = this.payload['timer'] as Record<string, unknown> | undefined
    if (!timer) return '—'
    switch (timer['mode']) {
      case 'countdown':
        return `Cuenta atrás: ${timer['seconds']} s`
      case 'beat_pulse':
        return `Pulso automático: ${timer['bpm']} bpm`
      default:
        return 'Libre'
    }
  }

  get answerModeLabel(): string {
    const am = this.payload['answerMode'] as Record<string, unknown> | undefined
    if (!am) return '—'
    switch (am['mode']) {
      case 'all_chromatic':
        return 'Las 12 notas'
      case 'multiple_choice':
        return `${am['choiceCount']} opciones`
      default:
        return 'Solo las del ejercicio'
    }
  }

  get wrongAnswerLabel(): string {
    switch (this.payload['onWrongAnswer']) {
      case 'manual_advance':
        return 'Avance manual'
      case 'block_until_correct':
        return 'Bloquear hasta acertar'
      default:
        return 'Avance automático'
    }
  }
}
