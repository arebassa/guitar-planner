import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { ChordService } from '../../../application/chord.service'
import { ChordFingeringService } from '../../../application/chord-fingering.service'
import { ChordProgressionService } from '../../../application/chord-progression.service'
import type { Chord } from '../../../domain/chord'
import type { ChordFingering } from '../../../domain/chord-fingering'
import type { ChordProgression } from '../../../domain/chord-progression'
import type { ChordEntry } from '../../../domain/chord-progression-exercise'

let sequence = 0
/** `crypto.randomUUID` needs a secure context, which the LAN address is not. */
export const newEntryId = (): string => `c-${Date.now().toString(36)}-${(sequence++).toString(36)}`

/** Where the next chord picked in the search box goes. */
type Target = { kind: 'append' } | { kind: 'insert' | 'replace'; index: number }

/**
 * The chords of a `chord_progression` exercise "by chords": one row per
 * appearance, each with its own fingering and duration.
 * See specs/ui/chord-progression-exercise-form.spec.md.
 */
@Component({
  selector: 'app-progression-chords-editor',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, InputNumber, Select],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      ol {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-ground);
      }
      li.targeted {
        border-color: var(--primary-color);
      }
      .position {
        min-width: 2ch;
        color: var(--text-color-secondary);
      }
      .name {
        font-weight: 700;
        min-width: 56px;
        flex: 1 1 56px;
        overflow-wrap: anywhere;
      }
      .fingering {
        width: 170px;
        max-width: 100%;
      }
      .beats {
        display: flex;
        align-items: center;
        gap: 2px;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
      }
      .hint {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
    `,
  ],
  template: `
    @if (progressions().length > 0) {
      <p-select
        inputId="field-load-progression"
        [options]="progressions()"
        optionLabel="name"
        [ngModel]="null"
        [ariaLabel]="'exercise.chord_progression.load_library' | translate"
        [placeholder]="'exercise.chord_progression.load_library' | translate"
        [filter]="true"
        filterBy="name"
        styleClass="w-full"
        #progressionPicker
        (onChange)="loadProgression($event.value); progressionPicker.clear()"
      />
    }

    <ol>
      @for (
        entry of entries;
        track entry.id;
        let i = $index;
        let first = $first;
        let last = $last
      ) {
        <li [class.targeted]="isTargeted(i)">
          <span class="position">{{ i + 1 }}</span>
          <span class="name">{{ nameOf(entry.chordId) }}</span>
          <p-select
            class="fingering"
            [options]="fingeringsOf(entry.chordId)"
            optionLabel="label"
            optionValue="id"
            [ngModel]="entry.fingeringId"
            [showClear]="true"
            appendTo="body"
            styleClass="w-full"
            [ariaLabel]="'exercise.chord_progression.fingering' | translate"
            [placeholder]="'exercise.chord_progression.fingering' | translate"
            (onChange)="patch(i, { fingeringId: $event.value ?? null })"
          />
          <span class="beats">
            <p-inputnumber
              [ngModel]="entry.beats ?? null"
              [min]="1"
              [max]="64"
              [inputStyle]="{ width: '9ch' }"
              [ariaLabel]="'exercise.chord_progression.beats' | translate"
              [placeholder]="
                'exercise.chord_progression.inherited_beats' | translate: { count: inheritedBeats }
              "
              (onInput)="setBeats(i, $event.value)"
              (ngModelChange)="setBeats(i, $event)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-undo"
              [disabled]="entry.beats === undefined"
              [ariaLabel]="'exercise.chord_progression.reset_beats' | translate"
              (onClick)="setBeats(i, null)"
            />
          </span>
          <span class="actions">
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-arrow-up"
              [disabled]="first"
              [ariaLabel]="'action.move_up' | translate"
              (onClick)="move(i, -1)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-arrow-down"
              [disabled]="last"
              [ariaLabel]="'action.move_down' | translate"
              (onClick)="move(i, 1)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-clone"
              [ariaLabel]="'action.duplicate' | translate"
              (onClick)="duplicate(i)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-plus"
              [ariaLabel]="'exercise.chord_progression.insert_before' | translate"
              (onClick)="aim({ kind: 'insert', index: i })"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-pencil"
              [ariaLabel]="'exercise.chord_progression.change_chord' | translate"
              (onClick)="aim({ kind: 'replace', index: i })"
            />
            <p-button
              [text]="true"
              severity="danger"
              icon="pi pi-trash"
              [ariaLabel]="'action.remove' | translate"
              (onClick)="remove(i)"
            />
          </span>
        </li>
      }
    </ol>

    @if (target(); as t) {
      @if (t.kind !== 'append') {
        <span class="hint">
          {{ 'exercise.chord_progression.target_' + t.kind | translate: { position: t.index + 1 } }}
          <p-button
            [text]="true"
            size="small"
            [label]="'action.cancel' | translate"
            (onClick)="aim({ kind: 'append' })"
          />
        </span>
      }
    }
    <p-select
      #chordPicker
      inputId="field-chord-search"
      [options]="chordOptions()"
      optionLabel="name"
      [ngModel]="null"
      [filter]="true"
      filterBy="name"
      filterMatchMode="startsWith"
      [resetFilterOnHide]="true"
      appendTo="body"
      styleClass="w-full"
      [ariaLabel]="'exercise.chord_progression.add_chord' | translate"
      [placeholder]="'exercise.chord_progression.add_chord' | translate"
      (onChange)="pick($event.value); chordPicker.clear()"
    />
  `,
})
export class ProgressionChordsEditorComponent implements OnInit {
  @Input({ required: true }) entries: ChordEntry[] = []
  @Input() inheritedBeats = 4
  @Output() readonly entriesChange = new EventEmitter<ChordEntry[]>()
  /** Names of the chords seen so far, for the preview of the parent. */
  @Output() readonly namesChange = new EventEmitter<Map<string, string>>()

  private readonly chords = inject(ChordService)
  private readonly fingerings = inject(ChordFingeringService)
  private readonly library = inject(ChordProgressionService)

  /** Alphabetical, so the exact name leads what a typed prefix leaves. */
  readonly chordOptions = signal<Chord[]>([])
  readonly progressions = signal<ChordProgression[]>([])
  readonly target = signal<Target>({ kind: 'append' })
  private readonly names = signal(new Map<string, string>())
  private readonly byChord = signal(new Map<string, ChordFingering[]>())
  private readonly requested = new Set<string>()

  async ngOnInit(): Promise<void> {
    const [chords, progressions] = await Promise.all([
      this.chords.search(''),
      this.library.getAll().catch(() => []),
    ])
    this.remember(chords)
    this.chordOptions.set(chords)
    this.progressions.set(progressions)
  }

  private remember(chords: Chord[]): void {
    const next = new Map(this.names())
    for (const c of chords) next.set(c.id, c.name)
    this.names.set(next)
    this.namesChange.emit(next)
  }

  nameOf(chordId: string): string {
    return this.names().get(chordId) ?? '?'
  }

  /** Loaded the first time a chord is shown. */
  fingeringsOf(chordId: string): ChordFingering[] {
    if (!this.requested.has(chordId)) {
      this.requested.add(chordId)
      this.fingerings
        .getAll(chordId)
        .then((all) => this.byChord.update((map) => new Map(map).set(chordId, all)))
        .catch(() => this.requested.delete(chordId))
    }
    return this.byChord().get(chordId) ?? NONE
  }

  aim(target: Target): void {
    this.target.set(target)
  }

  isTargeted(index: number): boolean {
    const t = this.target()
    return t.kind !== 'append' && t.index === index
  }

  pick(chord: Chord): void {
    const target = this.target()
    const next = [...this.entries]
    const added: ChordEntry = { id: newEntryId(), chordId: chord.id, fingeringId: null }
    if (target.kind === 'append') next.push(added)
    else if (target.kind === 'insert') next.splice(target.index, 0, added)
    else next[target.index] = { ...next[target.index], chordId: chord.id, fingeringId: null }
    this.target.set({ kind: 'append' })
    this.emit(next)
  }

  /** A copy: the library progression and the exercise stay independent. */
  loadProgression(progression: ChordProgression): void {
    this.emit([...this.entries, ...progression.chords.map((ref) => ({ id: newEntryId(), ...ref }))])
  }

  patch(index: number, change: Partial<ChordEntry>): void {
    this.emit(this.entries.map((e, i) => (i === index ? { ...e, ...change } : e)))
  }

  setBeats(index: number, value: number | string | null): void {
    const beats = typeof value === 'number' && value >= 1 ? Math.min(64, value) : undefined
    this.emit(
      this.entries.map((e, i) => {
        if (i !== index) return e
        const { beats: _previous, ...rest } = e
        return beats === undefined ? rest : { ...rest, beats }
      }),
    )
  }

  move(index: number, step: -1 | 1): void {
    const next = [...this.entries]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    this.emit(next)
  }

  duplicate(index: number): void {
    const next = [...this.entries]
    next.splice(index + 1, 0, { ...next[index], id: newEntryId() })
    this.emit(next)
  }

  remove(index: number): void {
    this.target.set({ kind: 'append' })
    this.emit(this.entries.filter((_, i) => i !== index))
  }

  private emit(entries: ChordEntry[]): void {
    this.entries = entries
    this.entriesChange.emit(entries)
  }
}

/** One array, so that the select does not see new options on every check. */
const NONE: ChordFingering[] = []
