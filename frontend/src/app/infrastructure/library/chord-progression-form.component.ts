import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core'
import { ReactiveFormsModule, type FormGroup } from '@angular/forms'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { AutoComplete } from 'primeng/autocomplete'
import { signal } from '@angular/core'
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
      .chord-palette {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 12px;
        background: color-mix(in srgb, var(--primary-color) 5%, var(--surface-card));
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        border-radius: 6px;
        min-height: 44px;
      }
      /* Each chip: drag handle on the left label + × button on the right */
      .chord-chip {
        display: flex;
        align-items: stretch;
        background: color-mix(in srgb, var(--primary-color) 10%, var(--surface-card));
        border: 1px solid var(--primary-color);
        border-radius: 20px;
        overflow: hidden;
      }
      .chord-chip-handle {
        display: flex;
        align-items: center;
        padding: 5px 6px 5px 12px;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary-color);
        cursor: grab;
        user-select: none;
      }
      .chord-chip-handle:active {
        cursor: grabbing;
      }
      .chord-chip-remove {
        width: 26px;
        border: none;
        border-left: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        background: transparent;
        color: var(--primary-color);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        opacity: 0.65;
        transition:
          background 0.15s,
          opacity 0.15s;
        flex-shrink: 0;
      }
      .chord-chip-remove:hover {
        opacity: 1;
        background: color-mix(in srgb, var(--primary-color) 20%, transparent);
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
        position: relative;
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
      .chord-card-delete {
        position: absolute;
        top: -7px;
        right: -7px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: none;
        background: var(--surface-card);
        color: var(--text-color-secondary);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        opacity: 0;
        transition:
          opacity 0.15s,
          color 0.15s,
          background 0.15s;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
      }
      .chord-drag-item:hover .chord-card-delete {
        opacity: 1;
      }
      .chord-card-delete:hover {
        color: #ef4444;
        background: color-mix(in srgb, #ef4444 15%, var(--surface-card));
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

        <!-- Single-mode search: clears after each selection -->
        <p-autocomplete
          id="field-progression-chords"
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
          <!-- Palette: CDK-draggable chips, each with a × removal button -->
          <div
            #paletteList="cdkDropList"
            cdkDropList
            cdkDropListSortingDisabled
            [cdkDropListConnectedTo]="[progressionList]"
            [cdkDropListData]="paletteChords"
            [cdkDropListEnterPredicate]="rejectAll"
            class="chord-palette"
          >
            @for (chord of paletteChords; track chord.id) {
              <div cdkDrag [cdkDragData]="chord" class="chord-chip">
                <span cdkDragHandle class="chord-chip-handle">
                  {{ chord.name }}
                </span>
                <button
                  type="button"
                  class="chord-chip-remove"
                  (click)="removeChord(chord)"
                  [attr.aria-label]="'action.remove' | translate"
                >
                  <i class="pi pi-times" style="font-size:9px"></i>
                </button>
                <ng-template cdkDragPreview>
                  <div class="chord-pill-preview">{{ chord.name }}</div>
                </ng-template>
              </div>
            }
          </div>

          <p class="progression-label">
            {{ 'library.chord_progression.progression_label' | translate }}
          </p>

          <!-- Progression grid: accepts drops from palette + reorderable -->
          <div
            #progressionList="cdkDropList"
            cdkDropList
            cdkDropListOrientation="mixed"
            [cdkDropListData]="orderedChords"
            (cdkDropListDropped)="onDrop($event)"
            class="chord-drag-list"
          >
            @for (ref of orderedChords; track $index) {
              <div cdkDrag class="chord-drag-item">
                <button
                  type="button"
                  class="chord-card-delete"
                  (click)="removeFromProgression($index)"
                  [attr.aria-label]="'action.remove' | translate"
                >
                  <i class="pi pi-times" style="font-size:8px"></i>
                </button>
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
  private readonly chordNameCache = new Map<string, string>()

  /** Unique Chord objects in the palette — used to render draggable chips. */
  paletteChords: Chord[] = []
  /** The progression sequence — may contain repeated chords. */
  orderedChords: ChordRef[] = []
  /** Bound to the single-mode autocomplete; cleared after each selection. */
  searchQuery: Chord | null = null

  ngOnInit(): void {
    const existing = this.ctrl('chords').value
    if (existing.length > 0) {
      this.orderedChords = [...existing]
      this.chordService.search('').then((chords) => {
        for (const c of chords) this.chordNameCache.set(c.id, c.name)
        // Build unique palette from the progression
        const seen = new Set<string>()
        this.paletteChords = existing
          .filter((ref) => {
            if (seen.has(ref.chordId)) return false
            seen.add(ref.chordId)
            return true
          })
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
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
    // Clear the search input after selection
    setTimeout(() => {
      this.searchQuery = null
    }, 0)
  }

  removeChord(chord: Chord): void {
    this.paletteChords = this.paletteChords.filter((c) => c.id !== chord.id)
    this.orderedChords = this.orderedChords.filter((r) => r.chordId !== chord.id)
    this.ctrl('chords').setValue([...this.orderedChords])
    this.touched.emit()
  }

  onDrop(event: CdkDragDrop<ChordRef[]>): void {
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

  removeFromProgression(index: number): void {
    this.orderedChords = this.orderedChords.filter((_, i) => i !== index)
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
