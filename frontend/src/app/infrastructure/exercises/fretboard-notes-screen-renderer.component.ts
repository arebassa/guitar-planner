import { Component, Input } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'

const ENHARMONIC: Record<string, string> = {
  'C#': 'C# / Db',
  'D#': 'D# / Eb',
  'F#': 'F# / Gb',
  'G#': 'G# / Ab',
  'A#': 'A# / Bb',
}

@Component({
  selector: 'app-fretboard-notes-screen-renderer',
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
      .note-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .note-chip {
        background: var(--primary-pale, #164e63);
        color: var(--primary-color, #22d3ee);
        border-radius: 4px;
        padding: 1px 7px;
        font-size: 0.78rem;
        font-weight: 600;
        font-family: var(--font-mono);
      }
    `,
  ],
  template: `
    <div class="renderer-grid">
      <div class="renderer-row">
        <span class="renderer-label">{{ 'exercise.fretboard_notes.fret_window' | translate }}</span>
        <span class="renderer-value">{{ payload['fretFrom'] }}–{{ payload['fretTo'] }}</span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{ 'exercise.fretboard_notes.strings' | translate }}</span>
        <span class="renderer-value">{{ stringsLabel }}</span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{
          'exercise.fretboard_notes.allowed_notes' | translate
        }}</span>
        <span class="renderer-value">
          <span class="note-chips">
            @for (note of allowedNotes; track note) {
              <span class="note-chip">{{ enharmonicLabel(note) }}</span>
            }
          </span>
        </span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{ 'exercise.fretboard_notes.note_count' | translate }}</span>
        <span class="renderer-value">
          @if (payload['noteCount'] === null || payload['noteCount'] === undefined) {
            {{ 'exercise.fretboard_notes.infinite' | translate }}
          } @else {
            {{ payload['noteCount'] }}
          }
        </span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{ 'exercise.fretboard_notes.timer_mode' | translate }}</span>
        <span class="renderer-value">{{ timerLabel }}</span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{ 'exercise.fretboard_notes.answer_mode' | translate }}</span>
        <span class="renderer-value">{{ answerModeLabel }}</span>
      </div>
      <div class="renderer-row">
        <span class="renderer-label">{{
          'exercise.fretboard_notes.on_wrong_answer' | translate
        }}</span>
        <span class="renderer-value">{{ wrongAnswerLabel }}</span>
      </div>
    </div>
  `,
})
export class FretboardNotesScreenRendererComponent {
  @Input({ required: true }) payload!: Record<string, unknown>

  get allowedNotes(): string[] {
    return Array.isArray(this.payload['allowedNotes'])
      ? (this.payload['allowedNotes'] as string[])
      : []
  }

  get stringsLabel(): string {
    const strings = Array.isArray(this.payload['strings'])
      ? (this.payload['strings'] as number[])
      : []
    return strings.join(' · ')
  }

  get timerLabel(): string {
    const timer = this.payload['timer'] as Record<string, unknown> | undefined
    if (!timer) return '—'
    switch (timer['mode']) {
      case 'countdown':
        return `Cuenta atrás: ${timer['seconds']} s`
      case 'metronome':
        return `Metrónomo: ${timer['bpm']} bpm`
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

  enharmonicLabel(note: string): string {
    return ENHARMONIC[note] ?? note
  }
}
