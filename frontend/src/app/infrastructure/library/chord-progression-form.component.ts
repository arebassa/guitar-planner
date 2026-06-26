import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core'
import { ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { AutoComplete } from 'primeng/autocomplete'
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'
import type { ChordRef } from '../../domain/chord-progression'
import { createChordProgressionFormControls } from './chord-progression-form.utils'
import { ChordFingeringPickerComponent } from './chord-fingering-picker.component'

@Component({
  selector: 'app-chord-progression-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    InputText,
    AutoComplete,
    DragDropModule,
    ChordFingeringPickerComponent,
  ],
  styles: [
    `
      .chord-progression-form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
      }
      /* ── Palette (drag source) ── */
      .chord-palette-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--primary-color);
        margin-top: 8px;
      }
      .chord-palette {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 12px;
        background: color-mix(in srgb, var(--primary-color) 5%, var(--surface-card));
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        border-radius: 6px;
        min-height: 42px;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .chord-pill {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 5px 12px;
        background: color-mix(in srgb, var(--primary-color) 10%, var(--surface-card));
        border: 1px solid var(--primary-color);
        border-radius: 20px;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary-color);
        cursor: grab;
        user-select: none;
        transition:
          background 0.15s,
          box-shadow 0.15s;
      }
      .chord-pill:hover {
        background: color-mix(in srgb, var(--primary-color) 20%, var(--surface-card));
        box-shadow: 0 0 0 1px var(--primary-color);
      }
      .chord-pill:active {
        cursor: grabbing;
      }
      .chord-pill-preview {
        padding: 5px 12px;
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 20px;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary-color);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
      }
      /* ── Progression grid (drag target + reorder) ── */
      .chord-drag-list {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 8px;
        padding: 8px;
        border: 1px dashed transparent;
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
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 8px 6px 6px;
        width: 72px;
        background: var(--surface-hover);
        border: 1px solid transparent;
        border-radius: 6px;
        cursor: grab;
        transition:
          border-color 0.15s,
          background 0.15s;
        box-sizing: border-box;
        user-select: none;
      }
      .chord-drag-item:hover {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 6%, var(--surface-hover));
      }
      .chord-card-name {
        font-size: 12px;
        font-weight: 600;
        color: var(--text-color);
        text-align: center;
        width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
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
    <div class="chord-progression-form">
      <div class="field">
        <label for="field-progression-name">{{
          'library.chord_progression.field.name' | translate
        }}</label>
        <input
          pInputText
          id="field-progression-name"
          [formControl]="ctrl('name')"
          (blur)="touched.emit()"
          style="width: 100%"
        />
      </div>

      <div class="field">
        <label for="field-progression-chords">{{
          'library.chord_progression.field.chords' | translate
        }}</label>
        <p-autocomplete
          id="field-progression-chords"
          [suggestions]="chordSearchResults()"
          field="name"
          [multiple]="true"
          [(ngModel)]="autocompleteSelection"
          (completeMethod)="searchChords($event)"
          (onSelect)="onChordSelected($event)"
          (onUnselect)="onChordRemoved($event)"
          [placeholder]="'library.chord_progression.field.chords_placeholder' | translate"
        >
          <ng-template #selecteditem let-chord>{{ chord.name }}</ng-template>
          <ng-template #item let-chord>{{ chord.name }}</ng-template>
        </p-autocomplete>

        @if (paletteChords().length > 0) {
          <p class="chord-palette-label">
            <i class="pi pi-arrow-down" style="font-size:10px"></i>
            {{ 'library.chord_progression.drag_hint' | translate }}
          </p>
          <!-- Palette: draggable chord pills, connected to progression grid -->
          <div
            #paletteList="cdkDropList"
            cdkDropList
            cdkDropListSortingDisabled
            [cdkDropListConnectedTo]="[progressionList]"
            [cdkDropListData]="autocompleteSelection"
            [cdkDropListEnterPredicate]="rejectAll"
            class="chord-palette"
          >
            @for (chord of autocompleteSelection; track chord.id) {
              <div cdkDrag [cdkDragData]="chord" class="chord-pill">
                <i class="pi pi-arrows-alt" style="font-size:10px; opacity:0.7"></i>
                {{ chord.name }}
                <ng-template cdkDragPreview>
                  <div class="chord-pill-preview">{{ chord.name }}</div>
                </ng-template>
              </div>
            }
          </div>

          <!-- Progression grid: accepts drops from palette + reorderable -->
          <div
            #progressionList="cdkDropList"
            cdkDropList
            [cdkDropListData]="orderedChords"
            (cdkDropListDropped)="onDrop($event)"
            class="chord-drag-list"
          >
            @for (ref of orderedChords; track $index) {
              <div cdkDrag class="chord-drag-item">
                <app-chord-fingering-picker
                  style="width: 60px"
                  [chordId]="ref.chordId"
                  [value]="ref.fingeringId"
                  (valueChange)="onFingeringChange($index, $event)"
                />
                <span class="chord-card-name">{{ chordNameById(ref.chordId) }}</span>
              </div>
            }
          </div>
        }
      </div>

      <div class="field">
        <label for="field-progression-key">{{
          'library.chord_progression.field.key' | translate
        }}</label>
        <input
          pInputText
          id="field-progression-key"
          [formControl]="ctrl('key')"
          style="width: 100%"
        />
      </div>
    </div>
  `,
})
export class ChordProgressionFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createChordProgressionFormControls>>
  @Output() touched = new EventEmitter<void>()

  private readonly chordService = inject(ChordService)

  readonly chordSearchResults = signal<Chord[]>([])
  /** Unique chords in the palette (no fingerings — those live in orderedChords). */
  readonly paletteChords = signal<ChordRef[]>([])
  private readonly chordNameCache = new Map<string, string>()

  autocompleteSelection: Chord[] = []
  /** The progression sequence — may contain repeated chords. */
  orderedChords: ChordRef[] = []

  ngOnInit(): void {
    const existing = this.ctrl('chords').value
    if (existing.length > 0) {
      this.orderedChords = [...existing]
      // Build unique palette from the progression
      const seen = new Set<string>()
      const palette = existing.filter((ref) => {
        if (seen.has(ref.chordId)) return false
        seen.add(ref.chordId)
        return true
      })
      this.paletteChords.set(palette)
      this.chordService.search('').then((chords) => {
        for (const c of chords) this.chordNameCache.set(c.id, c.name)
        this.autocompleteSelection = palette
          .map((ref) => chords.find((c) => c.id === ref.chordId))
          .filter((c): c is Chord => c !== undefined)
      })
    }
  }

  ctrl<K extends keyof ReturnType<typeof createChordProgressionFormControls>>(
    name: K,
  ): ReturnType<typeof createChordProgressionFormControls>[K] {
    return this.form.controls[name]
  }

  searchChords(event: { query: string }): void {
    this.chordService.search(event.query).then((results) => {
      for (const c of results) this.chordNameCache.set(c.id, c.name)
      this.chordSearchResults.set(results)
    })
  }

  onChordSelected(event: { value: Chord }): void {
    const chord = event.value
    this.chordNameCache.set(chord.id, chord.name)
    const ref: ChordRef = { chordId: chord.id, fingeringId: null }
    // Add to palette (unique)
    this.paletteChords.update((list) => [...list, ref])
    // Auto-add one instance to the progression
    this.orderedChords = [...this.orderedChords, ref]
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
  }

  onChordRemoved(event: { value: Chord }): void {
    // Remove from palette
    this.paletteChords.update((list) => list.filter((r) => r.chordId !== event.value.id))
    // Remove ALL instances from progression
    this.orderedChords = this.orderedChords.filter((r) => r.chordId !== event.value.id)
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    if (event.previousContainer === event.container) {
      // Reorder within progression
      moveItemInArray(this.orderedChords, event.previousIndex, event.currentIndex)
    } else {
      // Drag from palette — insert a new instance at drop position
      const chord = event.item.data as Chord
      this.orderedChords = [
        ...this.orderedChords.slice(0, event.currentIndex),
        { chordId: chord.id, fingeringId: null },
        ...this.orderedChords.slice(event.currentIndex),
      ]
    }
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
  }

  onFingeringChange(index: number, fingeringId: string | null): void {
    this.orderedChords = this.orderedChords.map((r, i) => (i === index ? { ...r, fingeringId } : r))
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
  }

  /** Prevents progression cards from being dropped back onto the palette. */
  readonly rejectAll = () => false
}
