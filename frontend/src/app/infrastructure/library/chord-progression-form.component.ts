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
      .chord-drag-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .chord-drag-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 8px;
        background: var(--surface-hover);
        border: 1px solid transparent;
        border-radius: 4px;
        transition: border-color 0.15s;
        box-sizing: border-box;
      }
      .chord-drag-item:hover {
        border-color: var(--surface-border);
      }
      .chord-drag-handle {
        cursor: grab;
        color: var(--text-color-secondary);
        display: flex;
        align-items: center;
        padding: 2px 2px;
        flex-shrink: 0;
      }
      .chord-drag-handle:active {
        cursor: grabbing;
      }
      .chord-drag-name {
        flex: 1;
        font-size: 14px;
        color: var(--text-color);
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cdk-drag-preview {
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 4px;
        padding: 4px 8px;
        display: flex;
        align-items: center;
        gap: 8px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      }
      .cdk-drag-placeholder {
        background: var(--surface-border);
        border-radius: 4px;
        opacity: 0.4;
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

        @if (selectedChords().length > 0) {
          <div cdkDropList (cdkDropListDropped)="onDrop($event)" class="chord-drag-list">
            @for (ref of orderedChords; track ref.chordId) {
              <div cdkDrag class="chord-drag-item">
                <span class="chord-drag-handle" cdkDragHandle>
                  <i class="pi pi-bars"></i>
                </span>
                <span class="chord-drag-name">{{ chordNameById(ref.chordId) }}</span>
                <app-chord-fingering-picker
                  [chordId]="ref.chordId"
                  [value]="ref.fingeringId"
                  (valueChange)="onFingeringChange(ref.chordId, $event)"
                />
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
  readonly selectedChords = signal<ChordRef[]>([])
  private readonly chordNameCache = new Map<string, string>()

  autocompleteSelection: Chord[] = []
  orderedChords: ChordRef[] = []

  ngOnInit(): void {
    const existing = this.ctrl('chords').value
    if (existing.length > 0) {
      this.selectedChords.set(existing)
      this.orderedChords = [...existing]
      this.chordService.search('').then((chords) => {
        for (const c of chords) this.chordNameCache.set(c.id, c.name)
        this.autocompleteSelection = existing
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
    const updated = [...this.selectedChords(), ref]
    this.selectedChords.set(updated)
    this.orderedChords = updated
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  onChordRemoved(event: { value: Chord }): void {
    const updated = this.selectedChords().filter((r) => r.chordId !== event.value.id)
    this.selectedChords.set(updated)
    this.orderedChords = updated
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  onDrop(event: CdkDragDrop<ChordRef[]>): void {
    moveItemInArray(this.orderedChords, event.previousIndex, event.currentIndex)
    const updated = [...this.orderedChords]
    this.selectedChords.set(updated)
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  onFingeringChange(chordId: string, fingeringId: string | null): void {
    const updated = this.selectedChords().map((r) =>
      r.chordId === chordId ? { ...r, fingeringId } : r,
    )
    this.selectedChords.set(updated)
    this.orderedChords = updated
    this.ctrl('chords').setValue(updated)
    this.touched.emit()
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
  }
}
