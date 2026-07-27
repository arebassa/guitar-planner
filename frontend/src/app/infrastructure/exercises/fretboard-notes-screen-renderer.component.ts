import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import type { FretboardDrill } from '../../domain/fretboard-drill'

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
    @if (drill()) {
      <div class="renderer-grid">
        <div class="renderer-row">
          <span class="renderer-label">{{ 'library.fretboard_drill.name' | translate }}</span>
          <span class="renderer-value">{{ drill()!.name }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.fretboard_notes.fret_window' | translate
          }}</span>
          <span class="renderer-value">{{ drill()!.fretFrom }}–{{ drill()!.fretTo }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.fretboard_notes.strings' | translate }}</span>
          <span class="renderer-value">{{ drill()!.strings.join(' · ') }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.fretboard_notes.allowed_notes' | translate
          }}</span>
          <span class="note-chips">
            @for (note of drill()!.allowedNotes; track note) {
              <span class="note-chip">{{ enharmonicLabel(note) }}</span>
            }
          </span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.fretboard_notes.timer_mode' | translate
          }}</span>
          <span class="renderer-value">{{ timerLabel }}</span>
        </div>
      </div>
    } @else if (legacyMode()) {
      <div class="renderer-grid">
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.fretboard_notes.fret_window' | translate
          }}</span>
          <span class="renderer-value">{{ payload['fretFrom'] }}–{{ payload['fretTo'] }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.fretboard_notes.strings' | translate }}</span>
          <span class="renderer-value">{{ legacyStrings }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.fretboard_notes.allowed_notes' | translate
          }}</span>
          <span class="note-chips">
            @for (note of legacyNotes; track note) {
              <span class="note-chip">{{ enharmonicLabel(note) }}</span>
            }
          </span>
        </div>
      </div>
    }
  `,
})
export class FretboardNotesScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly drillService = inject(FretboardDrillService)

  readonly drill = signal<FretboardDrill | null>(null)
  readonly legacyMode = signal(false)

  async ngOnInit(): Promise<void> {
    const drillId = this.payload['fretboardDrillId']
    if (typeof drillId === 'string' && drillId) {
      try {
        this.drill.set(await this.drillService.getOne(drillId))
      } catch {
        // drill not found — show nothing
      }
    } else if (this.payload['fretFrom'] !== undefined) {
      this.legacyMode.set(true)
    }
  }

  get timerLabel(): string {
    const d = this.drill()
    if (!d) return '—'
    const t = d.timer as { mode: string; seconds?: number; bpm?: number }
    if (t.mode === 'countdown') return `Cuenta atrás — ${t.seconds} s`
    if (t.mode === 'beat_pulse') return `Pulso automático — ${t.bpm} bpm`
    return 'Libre'
  }

  get legacyStrings(): string {
    return Array.isArray(this.payload['strings'])
      ? (this.payload['strings'] as number[]).join(' · ')
      : ''
  }

  get legacyNotes(): string[] {
    return Array.isArray(this.payload['allowedNotes'])
      ? (this.payload['allowedNotes'] as string[])
      : []
  }

  enharmonicLabel(note: string): string {
    return ENHARMONIC[note] ?? note
  }
}
