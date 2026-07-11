import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { AutoComplete } from 'primeng/autocomplete'
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'
import type { ChordRef } from '../../domain/chord-progression'
import { ChordFingeringCardComponent } from './chord-fingering-card.component'
import {
  OrderedChipListComponent,
  type OrderedChipItem,
} from '../shared/ordered-chip-list.component'

/**
 * Search + palette + drag-and-drop ordered sequence of chords, each with its
 * own fingering picker. A chord may appear more than once (repeats allowed) —
 * each occurrence carries an independent fingering. Extracted out of
 * ChordProgressionFormComponent so ChordChangesExerciseFormComponent's fixed
 * sequence editor can reuse the exact same interaction (search, reorder,
 * duplicate, per-position fingering, per-position delete) without duplicating
 * the palette/drop-list wiring. See ADR-... / specs/ui/chord-sequence-editor.spec.md.
 */
@Component({
  selector: 'app-chord-sequence-editor',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    AutoComplete,
    DragDropModule,
    ChordFingeringCardComponent,
    OrderedChipListComponent,
  ],
  styles: [
    `
      .progression-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
        margin-top: 4px;
      }
      .chord-drag-list {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px;
        border: 1px dashed var(--surface-border);
        border-radius: 6px;
        min-height: 60px;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .chord-drag-list.cdk-drop-list-receiving {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 4%, transparent);
      }
      .chord-drag-item {
        cursor: grab;
        user-select: none;
      }
      .cdk-drag-preview {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 8px 6px 6px;
        width: 72px;
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 6px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
        box-sizing: border-box;
      }
      .cdk-drag-placeholder {
        width: 72px;
        min-height: 96px;
        background: color-mix(in srgb, var(--primary-color) 10%, transparent);
        border: 1px dashed var(--primary-color);
        border-radius: 6px;
        opacity: 0.6;
      }
      .cdk-drag-animating {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
      .chord-drag-list.cdk-drop-list-dragging .chord-drag-item:not(.cdk-drag-placeholder) {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
    `,
  ],
  template: `
    <!-- Single-mode search: clears after each selection -->
    <p-autocomplete
      [attr.id]="fieldId"
      [suggestions]="chordSearchResults()"
      field="name"
      [multiple]="false"
      [(ngModel)]="searchQuery"
      (completeMethod)="searchChords($event)"
      (onSelect)="onChordSelected($event)"
      [placeholder]="'library.chord_progression.field.chords_placeholder' | translate"
      styleClass="w-full"
    >
      <ng-template #item let-chord>{{ chord.name }}</ng-template>
    </p-autocomplete>

    @if (paletteChords.length > 0) {
      <app-ordered-chip-list
        [items]="paletteItems"
        [connectedTo]="[sequenceList]"
        [removeAriaLabel]="'action.remove' | translate"
        (remove)="removeChord($event.data)"
      />

      <p class="progression-label">
        {{ 'library.chord_progression.progression_label' | translate }}
      </p>

      <!-- Sequence grid: accepts drops from palette + reorderable; repeats allowed -->
      <div
        #sequenceList="cdkDropList"
        cdkDropList
        cdkDropListOrientation="mixed"
        [cdkDropListData]="orderedChords"
        (cdkDropListDropped)="onDrop($event)"
        class="chord-drag-list"
      >
        @for (ref of orderedChords; track $index) {
          <div cdkDrag class="chord-drag-item">
            <app-chord-fingering-card
              [chordId]="ref.chordId"
              [name]="chordNameById(ref.chordId)"
              [fingeringId]="ref.fingeringId"
              [showDelete]="true"
              (fingeringIdChange)="onFingeringChange($index, $event)"
              (deleted)="removeFromEntry($index)"
            />
          </div>
        }
      </div>
    }
  `,
})
export class ChordSequenceEditorComponent implements OnInit {
  /** Seed read once on init. The parent should remount this component (e.g. via @if) to reseed it. */
  @Input() initialValue: ChordRef[] = []
  /** Optional id for the search input, so a caller's <label for="..."> can target it. */
  @Input() fieldId = 'chord-sequence-search'
  @Output() readonly valueChange = new EventEmitter<ChordRef[]>()

  private readonly chordService = inject(ChordService)

  readonly chordSearchResults = signal<Chord[]>([])
  private readonly chordNameCache = new Map<string, string>()

  /** Unique Chord objects in the palette — used to render draggable chips. */
  paletteChords: Chord[] = []
  /** The sequence — may contain repeated chords, each with its own fingering. */
  orderedChords: ChordRef[] = []
  /** Bound to the single-mode autocomplete; cleared after each selection. */
  searchQuery: Chord | null = null

  get paletteItems(): OrderedChipItem<Chord>[] {
    return this.paletteChords.map((chord) => ({
      id: chord.id,
      label: chord.name,
      data: chord,
    }))
  }

  ngOnInit(): void {
    this.seed(this.initialValue)
  }

  /** Imperatively replace the current content (e.g. "Load from progression"). */
  load(chords: ChordRef[]): void {
    this.seed(chords)
  }

  private seed(chords: ChordRef[]): void {
    if (chords.length === 0) {
      this.orderedChords = []
      this.paletteChords = []
      return
    }
    this.orderedChords = [...chords]
    this.chordService.search('').then((all) => {
      for (const c of all) this.chordNameCache.set(c.id, c.name)
      const seen = new Set<string>()
      this.paletteChords = chords
        .filter((ref) => {
          if (seen.has(ref.chordId)) return false
          seen.add(ref.chordId)
          return true
        })
        .map((ref) => all.find((c) => c.id === ref.chordId))
        .filter((c): c is Chord => c !== undefined)
    })
  }

  searchChords(event: { query: string }): void {
    this.chordService.search(event.query).then((results) => {
      for (const c of results) this.chordNameCache.set(c.id, c.name)
      this.chordSearchResults.set(results)
    })
  }

  onChordSelected(event: { value: Chord }): void {
    const chord = event.value
    // Ignore if already in palette
    if (this.paletteChords.find((c) => c.id === chord.id)) {
      setTimeout(() => {
        this.searchQuery = null
      }, 0)
      return
    }
    this.chordNameCache.set(chord.id, chord.name)
    this.paletteChords = [...this.paletteChords, chord]
    const ref: ChordRef = { chordId: chord.id, fingeringId: null }
    this.orderedChords = [...this.orderedChords, ref]
    this.emitChange()
    // Clear the search input after selection
    setTimeout(() => {
      this.searchQuery = null
    }, 0)
  }

  removeChord(chord: Chord): void {
    this.paletteChords = this.paletteChords.filter((c) => c.id !== chord.id)
    this.orderedChords = this.orderedChords.filter((r) => r.chordId !== chord.id)
    this.emitChange()
  }

  onDrop(event: CdkDragDrop<ChordRef[]>): void {
    if (event.previousContainer === event.container) {
      // Reorder within the sequence
      moveItemInArray(this.orderedChords, event.previousIndex, event.currentIndex)
    } else {
      // Drag from palette — insert a new instance at drop position (repeats allowed)
      const chord = event.item.data as Chord
      this.orderedChords = [
        ...this.orderedChords.slice(0, event.currentIndex),
        { chordId: chord.id, fingeringId: null },
        ...this.orderedChords.slice(event.currentIndex),
      ]
    }
    this.emitChange()
  }

  removeFromEntry(index: number): void {
    this.orderedChords = this.orderedChords.filter((_, i) => i !== index)
    this.emitChange()
  }

  onFingeringChange(index: number, fingeringId: string | null): void {
    this.orderedChords = this.orderedChords.map((r, i) => (i === index ? { ...r, fingeringId } : r))
    this.emitChange()
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
  }

  private emitChange(): void {
    this.valueChange.emit([...this.orderedChords])
  }
}
